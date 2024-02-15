import { nanoid } from 'npm:nanoid@5.0.5'
import { formatEther } from 'npm:ethers@6.9.1'
import { verifySignature } from '../utils/functions/verify-signature.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { getTransactionInfo } from '../utils/blockchain/functions/get-transaction-info.ts'
import { sendNotification } from '../utils/functions/send-notification.ts'
import { verifyHookWhitelisted } from '../utils/blockchain/functions/verify-hook-whitelisted.ts'
import { TxStatus } from '../utils/types/common-types.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { Logger } from '../utils/error/logger.ts'

const BLOCKCHAIN_HOOK_REWARD = Deno.env.get('BLOCKCHAIN_HOOK_REWARD') || ''
const BLOCKCHAIN_HOOK_SIGNING_KEY = Deno.env.get('BLOCKCHAIN_HOOK_SIGNING_KEY') || ''

const start = Date.now()
const id = nanoid(6)
const logger = new Logger({ id })

logger.debug('Start `reward-webhook` EF')

export interface IRewardWebhookRequest {
	webhookId: string;
	id: string;
	createdAt: string;
	type: string;
	event: {
		appId: string;
		network: string;
		transaction: {
			blockHash: string;
			blockNumber: bigint;
			from: string;
			gas: bigint;
			gasPrice: bigint;
			hash: string;
			input: string;
			nonce: bigint;
			to: string;
			transactionIndex: bigint;
			value: string;
			type: string;
			v: bigint;
			r: string;
			s: string;
		}
	}
}

Deno.serve(async (req) => {
	try {
		const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || ''
		const alchemySignature = req.headers.get('x-alchemy-signature') || ''
		const request = await req.json() as IRewardWebhookRequest
		const i18n = i18nInitializer()
	
		/** Check hook ip address */
		if (!verifyHookWhitelisted(ip)) return logger.fatalError(ErrorCodes.unauthorized, `IP not authorized: ${ip}`)

		/** Check hook id */
		if (request.webhookId !== BLOCKCHAIN_HOOK_REWARD) return logger.fatalError(ErrorCodes.unauthorized, `WebhookId not authorized: ${request.webhookId}`)

		/** Check hook type */
		if (request.type !== 'MINED_TRANSACTION') return logger.fatalError(ErrorCodes.unauthorized, `Type not authorized: ${request.type}`)

		/** Check alchemy signature */
		const isValidSignature = verifySignature(JSON.stringify(request), alchemySignature, BLOCKCHAIN_HOOK_SIGNING_KEY)
		if (!isValidSignature) return logger.fatalError(ErrorCodes.unauthorized, `Signature not authorized: ${alchemySignature}`)

		/** Fees */
		let fees = 0.0
		const gasUsed = request?.event?.transaction?.gas
		const gasPrice = request?.event?.transaction?.gasPrice
		if (!gasUsed) return logger.fatalError(ErrorCodes.internal_server_error, `Gas used not found on ${request.event?.transaction?.hash}.`)
		if (!gasPrice) return logger.fatalError(ErrorCodes.internal_server_error, `Gas price not found on ${request.event?.transaction?.hash}.`)
		const gasCost = gasPrice * gasUsed
		fees = parseFloat(formatEther(gasCost))

		/** Status */
		let status: TxStatus = 'pending'
		if(request.event?.transaction?.hash) {
			try {
				const tx = await getTransactionInfo(request.event.transaction.hash)
				if (tx?.status === 1) status ='success'
				else if (tx?.status === 0) status = 'failed'
			} catch (e) {
				return logger.fatalError(ErrorCodes.blockchain_tx_failed, e)
			}
		}

		/** Save new status of transaction in database */
		const date = new Date().toISOString()
		const { data, error } = await supabaseService.from('transaction').update({
			status,
			fees,
			updated_at: date,
			completed_at: date,
		}).match({
			hash: request.event.transaction.hash,
		}).select()
		if (error) return logger.fatalError(ErrorCodes.db_update_failed, error)
		if (!data || data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `Transaction not found for hash: ${request.event.transaction.hash}`)
		logger.success(`Transaction ${request.event.transaction.hash} with status ${status} updated in database. (time: ${Date.now() - start}ms)`)

		/** Notify user */
		if (status === 'success' && data) {
			const { user_id, amount, token_symbol } = data[0]
			const message = i18n.t('reward.user-reward-success', { amount, symbol: token_symbol })
			sendNotification({ user_id, body: message }, supabaseService)
				.then((res) => {
					logger.success(`Notification sent to user ${user_id}. (time: ${Date.now() - start}ms)`)
					logger.debug({notification: res})
				})
				.catch((err) => logger.error(ErrorCodes.notification_failed, err))
		}

	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}

	/** Response */
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
