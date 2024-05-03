import { formatEther } from 'npm:ethers@6.11.1'
import { verifySignature } from '../utils/blockchain/alchemy/verify-signature.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { sendNotification } from '../utils/functions/send-notification.ts'
import { verifyHookWhitelisted } from '../utils/blockchain/functions/verify-hook-whitelisted.ts'
import { TxStatus } from '../utils/types/common-types.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { Logger } from '../utils/error/logger.ts'
import { getTransactionReceipt } from '../utils/blockchain/functions/get-transaction-info.ts';

const BLOCKCHAIN_HOOK_ID = Deno.env.get('BLOCKCHAIN_HOOK_ID') || ''
const BLOCKCHAIN_HOOK_SIGNING_KEY = Deno.env.get('BLOCKCHAIN_HOOK_SIGNING_KEY') || ''
const BLOCKCHAIN_TRANSACTION_MAX_PENDING_TIME = parseInt(Deno.env.get('BLOCKCHAIN_TRANSACTION_MAX_PENDING_TIME') || '600')

export interface ITxConfirmationRequest {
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
	const logger = new Logger()
	logger.debug('Start `transaction-confirmation` EF')

	/** I18n translator */
	const i18n = i18nInitializer()

	try {
		const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || ''
		logger.debug(`IP: ${ip}`)
		const alchemySignature = req.headers.get('x-alchemy-signature') || ''
		const request = await req.json() as ITxConfirmationRequest
		logger.debug({ request })

		/** Check hook ip address */
		if (!verifyHookWhitelisted(ip)) return logger.fatalError(ErrorCodes.unauthorized, `IP not authorized: ${ip}`)

		/** Check hook id */
		if (request.webhookId !== BLOCKCHAIN_HOOK_ID) return logger.fatalError(ErrorCodes.unauthorized, `WebhookId not authorized: ${request.webhookId}`)

		/** Check hook type */
		if (request.type !== 'MINED_TRANSACTION') return logger.fatalError(ErrorCodes.unauthorized, `Type not authorized: ${request.type}`)

		/** Check alchemy signature */
		const isValidSignature = verifySignature(JSON.stringify(request), alchemySignature, BLOCKCHAIN_HOOK_SIGNING_KEY)
		if (!isValidSignature) return logger.fatalError(ErrorCodes.unauthorized, `Signature not authorized: ${alchemySignature}`)

		logger.debug({ event: request?.event })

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
				const tx = await getTransactionReceipt(request.event.transaction.hash)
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
			hash: request.event.transaction.hash.toLowerCase(),
		}).select()
		if (error) return logger.fatalError(ErrorCodes.db_update_failed, error)
		if (!data || data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `Transaction not found for hash: ${request.event.transaction.hash}`)
		logger.success(`Transaction ${request.event.transaction.hash} with status ${status} updated in database.`)

		/** Notify user */
		if (status === 'success' && data) {
			const { user_id, amount, token_symbol } = data[0]
			const message = i18n.t('transaction.transfer-success', { amount, symbol: token_symbol })
			sendNotification({ user_id, body: message }, supabaseService, logger)
				.then((res) => {
					logger.success(`Notification sent to user ${user_id}.`)
					logger.debug({ notification: res })
				})
				.catch((err) => logger.error(ErrorCodes.notification_failed, err))
		}

	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}

	try {
	/** Pending transaction not processed for a few minutes */
		const pendingTxDbResponse = await supabaseService
			.from('transaction')
			.select('*')
			.eq('status', 'pending')
			.lte('created_at', new Date(new Date().getTime() - BLOCKCHAIN_TRANSACTION_MAX_PENDING_TIME * 1000).toISOString())
		if (pendingTxDbResponse && pendingTxDbResponse.data && pendingTxDbResponse.data.length > 0) {
			for (const tx of pendingTxDbResponse.data) {
				const { hash } = tx
				if (hash) {
					const tx = await getTransactionReceipt(hash)
					if (tx && (!tx.blockHash || tx.blockHash === '')) {
						const date = new Date().toISOString()
						const status = tx.status === 1 ? 'success' : 'failed'
						const { data, error } = await supabaseService.from('transaction').update({
							status,
							updated_at: date,
							completed_at: date,
						}).match({
							hash: hash.toLowerCase(),
						}).select()
						if (error) return logger.fatalError(ErrorCodes.db_update_failed, error)
						if (!data || data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `Transaction not found for hash: ${hash}`)
						logger.success(`Transaction ${hash} with status ${status} updated in database.`)

						/** Notify user */
						if (status === 'success' && data) {
							const { user_id, amount, token_symbol } = data[0]
							const message = i18n.t('transaction.transfer-success', { amount, symbol: token_symbol })
							sendNotification({ user_id, body: message }, supabaseService, logger)
								.then((res) => {
									logger.success(`Notification sent to user ${user_id}.`)
									logger.debug({ notification: res })
								})
								.catch((err) => logger.error(ErrorCodes.notification_failed, err))
						}
					}
				}
			}
			logger.debug(`Pending transaction(s): ${pendingTxDbResponse.data.length}`)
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
