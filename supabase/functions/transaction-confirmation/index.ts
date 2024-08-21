import { formatEther } from 'npm:ethers@6.12.1'
import { verifySignature } from '../utils/blockchain/alchemy/verify-signature.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { sendNotification } from '../utils/functions/send-notification.ts'
import { verifyHookWhitelisted } from '../utils/blockchain/functions/verify-hook-whitelisted.ts'
import { RpcRecord, TxStatus } from '../utils/types/common-types.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { Logger } from '../utils/error/logger.ts'
import { getTransactionReceipt } from '../utils/blockchain/functions/get-transaction-info.ts'

const BLOCKCHAIN_HOOK_ID = Deno.env.get('BLOCKCHAIN_HOOK_ID') || ''
const BLOCKCHAIN_HOOK_SIGNING_KEY = Deno.env.get('BLOCKCHAIN_HOOK_SIGNING_KEY') || ''

export interface ITxConfirmationRequest {
	webhookId: string;
	id: string;
	createdAt: string;
	type: string;
	event: {
		appId: string;
		network: string;
		transaction: {
			accessList: [];
			blockHash: string;
			blockNumber: bigint;
			chainId: bigint | string;
			from: string;
			gas: bigint;
			gasPrice: bigint;
			hash: string;
			input: string;
			maxFeePerGas: bigint;
			maxPriorityFeePerGas: bigint;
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

		/** Check tx status from database */
		if (!request.event.transaction.hash) return logger.fatalError(ErrorCodes.internal_server_error, 'Transaction hash is required.')
		const txDbResponse = await supabaseService
			.from('transaction')
			.select()
			.eq('hash', request.event.transaction.hash.toLowerCase())
		const txData = txDbResponse && txDbResponse.data ? txDbResponse.data[0] : null
		if (txDbResponse.error) return logger.fatalError(ErrorCodes.transaction_not_found, txDbResponse.error)
		if (!txDbResponse.data || txDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.transaction_not_found, `Transaction not found for hash: ${request.event.transaction.hash}`)
		if (txData && txData.status !== 'pending') return logger.fatalError(ErrorCodes.transaction_already_processed, `Transaction not in pending for hash: ${request.event.transaction.hash}`)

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
			const { hash, chainId } = request.event.transaction
			try {
				/** RPC */
				let rpc: RpcRecord | null = null
				const chain_id = BigInt(chainId)
				const rpcResponse = await supabaseService.from('rpc').select('*').eq('chain_id', chain_id)
				if (rpcResponse && rpcResponse.data) {
					if (rpcResponse.data.length > 0) rpc = rpcResponse.data[0]
				}
				if (!rpc) return logger.fatalError(ErrorCodes.blockchain_initiate_failed, `RPC not found for chain_id ${chain_id}.`)

				const tx = await getTransactionReceipt({
					txHash: hash,
					rpc,
				})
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
			let receiver_id: number | undefined
			const { amount, token_symbol, to, type } = data[0]

			/** Donation receiver */
			if (type === 'donation') {
				logger.debug(`User ${data[0].user_id} has donated ${amount} ${token_symbol} to ${to}.`)
				if (to) {
					const walletData = await supabaseService
						.from('wallet')
						.select('*')
						.ilike('address', to)
					if (walletData.error) logger.error(ErrorCodes.wallet_not_found, walletData.error)
					if (walletData.data && walletData.data.length > 0) {
						receiver_id = walletData.data[0].user_id
					} else {
						logger.warn(ErrorCodes.wallet_not_found, `Wallet not found for address: ${to}`)
					}
				}
			}

			/** Default receiver */
			else {
				receiver_id = data[0].user_id
			}

			/** Send notification */
			if (receiver_id) {
				logger.debug(`Send notification to user: ${receiver_id}`)
				const message = i18n.t('transaction.transfer-success', { amount, symbol: token_symbol })
				sendNotification({ user_id: receiver_id, message, supabase: supabaseService, logger })
					.then()
					.catch((err) => logger.error(ErrorCodes.notification_failed, err))
			}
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
