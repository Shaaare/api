import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { getTransactionReceipt } from '../utils/blockchain/functions/get-transaction-info.ts'
import { getTransactionInfo } from '../utils/blockchain/functions/get-transaction-info.ts'
import { processSuccessTransaction } from './process-success-transaction.ts'
import { processFailedReward } from './process-failed-reward.ts'
import { processFailedDonate } from './process-failed-donate.ts'
import { processFeeUpdate } from './process-fee-update.ts'
import { processCancelledTransaction } from './process-cancelled-transaction.ts'
import { RpcRecord } from '../utils/types/common-types.ts'

const TX_LIMIT = 5
const RESCUE_PENDING_TIME = 30 * 24 * 60 * 60
const BLOCKCHAIN_SAFE_PENDING_TIME = parseInt(Deno.env.get('BLOCKCHAIN_SAFE_PENDING_TIME') || RESCUE_PENDING_TIME.toString())

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `transaction-retryer` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		let offset = 1
		let continueUpdating = true
		let rpc: RpcRecord | null = null
		/** Each pending transaction in database */
		while (continueUpdating) {
			/** Get TX_LIMIT transactions */
			const transacationsResponse = await supabaseService
				.from('transaction')
				.select('*')
				.eq('status', 'pending')
				.limit(TX_LIMIT)
				.gte('id', offset)
				.order('id', { ascending: true })
			if (transacationsResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, transacationsResponse.error)

			if (transacationsResponse && transacationsResponse.data && transacationsResponse.data.length > 0) {
				logger.debug(`${transacationsResponse.data.length} in pending transactions found.`)

				/** Stop while */
				if (transacationsResponse.data.length < TX_LIMIT) continueUpdating = false

				/** Transactions status update */
				const transactions = transacationsResponse.data
				for (let i = 0; i < transactions.length; i++) {
					const { id, hash, sent_at, type, chain_id } = transactions[i]
					offset = id + 1

					/** RPC */
					if (!rpc || rpc.chain_id !== chain_id) {
						// const { data: rpcResponse } = await supabaseService.from('rpc').select('*').eq('chain_id', chain_id)
						const rpcResponse = await supabaseService.from('rpc').select('*').eq('chain_id', chain_id)
						if (rpcResponse && rpcResponse.data) {
							const rpcResponse: RpcRecord | undefined = response.data ? response.data : undefined
							if (rpcResponse.data.length > 0) rpc = rpcResponse[0]
						}
					}
					if (!rpc) return logger.fatalError(ErrorCodes.blockchain_initiate_failed, `RPC not found for chain_id ${chain_id}.`)

					if (hash) {
						logger.debug(`Transaction ${hash} found.`)

						const sentAt = new Date(sent_at)
						const time_pending_limit = new Date(Date.now() - BLOCKCHAIN_SAFE_PENDING_TIME * 1000)
						const isExceededTimeLimit = sentAt < time_pending_limit
						logger.debug({ isExceededTimeLimit })

						/** Get transaction info from blockchain */
						const txInfo = await getTransactionInfo({ txHash: hash, rpc })
						logger.debug({ txInfo })

						/** Transaction is mined */
						if (txInfo && txInfo.blockHash) {

							/** Get transaction receipt info from blockchain */
							const txReceipt = await getTransactionReceipt({ txHash: hash, rpc })
							logger.debug({ txReceipt })

							if (txReceipt) {
								/** is success */
								if (txReceipt.status === 1) {
									try {
										await processSuccessTransaction({
											transaction: txReceipt,
											supabase: supabaseService,
											logger,
										})
									} catch (e) {
										logger.error(ErrorCodes.transaction_update_failed, e)
									}
								}
								/** is failed */
								else if (txReceipt.status === 0) {
									/** is reward failed */
									if (
										type === 'reward_kyc' ||
										type === 'reward_post' ||
										type === 'reward_profile_pic'
									) {
										try {
											await processFailedReward({
												data: transactions[i],
												transaction: txReceipt,
												supabase: supabaseService,
												logger,
											})
										} catch (e) {
											logger.error(ErrorCodes.reward_retry_failed, e)
										}
									}

									/** if donate failed */
									else if (type === 'donation') {
										try {
											await processFailedDonate({
												data: transactions[i],
												transaction: txReceipt,
												supabase: supabaseService,
												logger,
											})
										} catch (e) {
											logger.error(ErrorCodes.donate_failed, e)
										}
									}

									/** not implemented */
									else logger.error(ErrorCodes.transaction_type_not_implemented, `Type ${type} of transaction ${hash} is not implemented.`)
								}
							} else logger.error(ErrorCodes.rpc_failed, `Transaction receipt not found on ${hash}.`)
						}

						else if (txInfo && !txInfo.blockHash) {
							try {
								await processFeeUpdate({
									transaction: txInfo,
									supabase: supabaseService,
									logger,
								})
							} catch (e) {
								logger.error(ErrorCodes.transaction_fee_update_failed, e)
							}
						}

						/** If transaction has been canceled by the blockchain. For example, a tx with wrong fees. */
						else if (!txInfo) {
							try {
								await processCancelledTransaction({
									data: transactions[i],
									supabase: supabaseService,
									logger,
								})
							} catch (e) {
								logger.error(ErrorCodes.transaction_update_failed, e)
							}
						}
					} else logger.warn(ErrorCodes.transaction_not_found, `Transaction ${id} has no hash.`)
				}
			} else {
				logger.warn(ErrorCodes.transaction_not_found, `No pending transactions found.`)
				continueUpdating = false
				break
			}
		}

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
