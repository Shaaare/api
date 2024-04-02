import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { TransactionUpdate } from '../utils/types/common-types.ts'
import { getTransactionInfo } from '../utils/blockchain/functions/get-transaction-info.ts'
import { formatEther } from 'npm:ethers@6.11.1'
import { TxStatus } from '../utils/types/common-types.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'

const LIMIT = 5

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `reward-manual-confirmation` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		let continueUpdating = true
		while (continueUpdating) {
		/** Each 5 pendding transaction getTransactionInfo */
			const transacationsResponse = await supabaseService
				.from('transaction')
				.select()
				.eq('status', 'pending')
				.limit(LIMIT)
			if (transacationsResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, transacationsResponse.error)

			if (transacationsResponse && transacationsResponse.data && transacationsResponse.data.length > 0) {
				logger.debug(`${transacationsResponse.data.length} pendding transactions found.`)

				/** Stop while */
				if (transacationsResponse.data.length < LIMIT) continueUpdating = false

				/** Transactions status update */
				const transactions = transacationsResponse.data
				for (let i = 0; i < transactions.length; i++) {
					const { hash } = transactions[i]
					logger.debug(`Transaction ${hash} found.`)

					const transactionInfo = await getTransactionInfo(hash as string)
					logger.debug({ transactionInfo })
					if (transactionInfo && transactionInfo.blockHash) {
						/** Original hash */
						const { hash } = transactionInfo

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
					}
				}
			} else {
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

/* To invoke locally:

  1. Run `supabase start` (see: https://supabase.com/docs/reference/cli/supabase-start)
  2. Make an HTTP request:

  curl -i --location --request POST '{{API_URL}}/functions/v1/reward-manual-confirmation' \
    --header 'Authorization: Bearer {{ACCESS_TOKEN}}' \
    --header 'Content-Type: application/json' \
    --data '{"name":"Functions"}'

*/
