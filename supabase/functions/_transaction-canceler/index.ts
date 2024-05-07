import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { cancelTx } from '../utils/blockchain/functions/cancel-tx.ts'

/** @dev !!! Don't deploy !!! Use for local dev only */
Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `transaction-canceler` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		const { hash } = await req.json()
		if (!hash) return logger.fatalWarn(ErrorCodes.bad_request, 'Bad request')

		/** Get transaction data from database */
		const txResponse = await supabaseService
			.from('transaction')
			.select('*')
			.eq('hash', hash)
		const txData = txResponse && txResponse.data ? txResponse.data[0] : null
		if (txResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, txResponse.error)
		if (!txData) return logger.fatalWarn(ErrorCodes.transaction_not_found, `Transaction ${hash} not found.`)

		/** Check status */
		if (txData.status !== 'pending') return logger.fatalWarn(ErrorCodes.transaction_already_processed, `Transaction ${hash} is not in pending.`)

		/** Cancel transaction */
		await cancelTx({ data: txData, logger })

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
