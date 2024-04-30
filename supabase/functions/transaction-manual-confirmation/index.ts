import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { TransactionUpdate } from '../utils/types/common-types.ts'
import { getTransactionInfo } from '../utils/blockchain/functions/get-transaction-info.ts'
import { formatEther } from 'npm:ethers@6.11.1'
import { TxStatus } from '../utils/types/common-types.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'

const TX_LIMIT = 5
const RESCUE_PENDING_TIME = 30 * 24 * 60 * 60
const BLOCKCHAIN_SAFE_PENDING_TIME = parseInt(Deno.env.get('BLOCKCHAIN_SAFE_PENDING_TIME') || RESCUE_PENDING_TIME.toString())

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `transaction-manual-confirmation` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		let offset = 1
		let continueUpdating = true
		while (continueUpdating) {
		/** Each 5 pending transaction getTransactionInfo */
			const transacationsResponse = await supabaseService
				.from('transaction')
				.select('*')
				.eq('status', 'pending')
				.limit(TX_LIMIT)
				.gte('id', offset)
			if (transacationsResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, transacationsResponse.error)

			if (transacationsResponse && transacationsResponse.data && transacationsResponse.data.length > 0) {
				logger.debug(`${transacationsResponse.data.length} pending transactions found.`)

				/** Stop while */
				if (transacationsResponse.data.length < TX_LIMIT) continueUpdating = false

				/** Transactions status update */
				const transactions = transacationsResponse.data
				for (let i = 0; i < transactions.length; i++) {
					const { id, hash, sent_at } = transactions[i]
					offset = id + 1

					if (hash) {
						logger.debug(`Transaction ${hash} found.`)

						const sentAt = new Date(sent_at)
						const time_pending_limit = new Date(Date.now() - BLOCKCHAIN_SAFE_PENDING_TIME * 1000)
						const isExceededTimeLimit = sentAt < time_pending_limit
						logger.debug({ isExceededTimeLimit })

						const transactionInfo = await getTransactionInfo(hash as string)
						logger.debug({ transactionInfo })
						if (transactionInfo && transactionInfo.blockHash) {
						/** Status */
							let status: TxStatus = 'pending'
							if (transactionInfo.status === 1) status = 'success'
							else if (transactionInfo.status === 0) status = 'failed'
							logger.debug({ status })

							/** Fees */
							let fees = 0.0
							const { gasUsed, gasPrice } = transactionInfo
							if (!gasUsed) logger.error(ErrorCodes.internal_server_error, `Gas used not found on ${hash}.`)
							if (!gasPrice) logger.error(ErrorCodes.internal_server_error, `Gas price not found on ${hash}.`)
							if (gasUsed && gasPrice) {
								const gasCost = gasPrice * gasUsed
								fees = parseFloat(formatEther(gasCost))
							}
							logger.debug({ fees })

							/** New data */
							const date = new Date().toISOString()
							const newValues: TransactionUpdate = {
								status,
								fees,
								updated_at: date,
								completed_at: date,
							}

							/** Update */
							const updateResponse = await supabaseService
								.from('transaction')
								.update(newValues)
								.eq('hash', hash)
								.select()
							if (updateResponse && updateResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, updateResponse.error)
							if (!updateResponse || !updateResponse.data || updateResponse.data.length === 0) return logger.fatalError(ErrorCodes.internal_server_error, `Update transaction status has failed.`)
							logger.success(`Transaction ${hash} has status ${status}.`)
						}

						/** If transaction has canceled by the blockchain. For example, an tx with bad fees. */
						else if (!transactionInfo && isExceededTimeLimit) {
						/** New data */
							const date = new Date().toISOString()
							const newValues: TransactionUpdate = {
								status: 'failed',
								updated_at: date,
								completed_at: date,
							}

							/** Update */
							const updateResponse = await supabaseService
								.from('transaction')
								.update(newValues)
								.eq('hash', hash)
								.select()
							if (updateResponse && updateResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, updateResponse.error)
							else if (!updateResponse || !updateResponse.data || updateResponse.data.length === 0) return logger.fatalError(ErrorCodes.internal_server_error, `Update transaction status has failed.`)
							else logger.warn(ErrorCodes.blockchain_tx_failed, `Transaction ${hash} has been failed.`)
						}
					}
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
