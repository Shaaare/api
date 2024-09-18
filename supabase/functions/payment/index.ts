import { User } from 'npm:@supabase/supabase-js@2.43.1'
import { corsHeaders } from '../_shared/cors.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createUserClient, getAuthUser, supabaseService } from '../utils/database/supabase-client.ts'
import { IPaymentRequest } from './interfaces/payment-request.interface.ts'
import { processPreparePayment } from './process-prepare-payment.ts'
import { processPayment } from './process-payment.ts'

// Setup type definitions for built-in Supabase Runtime APIs
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'

/** @dev This EF return an object with type 'IPreparePaymentResponse' or 'TransactionRecord' */
Deno.serve(async (req): Promise<Response> => {
	const logger = new Logger()
	logger.debug('Start `payment` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
		const { promptId, from, functionSignature, nonce, sig } = await req.json() as IPaymentRequest
		if (!promptId) return logger.fatalWarn(ErrorCodes.bad_request, 'promptId is required.')

		/** Authenticate user */
		let authUser: User | undefined
		const supabase = createUserClient(req)
		if (!supabase) return logger.fatalError(ErrorCodes.unauthorized, 'Cannot initialize Supabase client.')
		try {
			authUser = await getAuthUser(supabase, req)
		} catch (e) {
			return logger.fatalError(ErrorCodes.unauthorized, e)
		}
		if (!authUser) return logger.fatalError(ErrorCodes.unauthorized, 'User not found.')
		logger.debug(`User uuid: ${authUser.id}`)

		/** User data */
		const { data: userData, error: userError } = await supabaseService
			.from('user')
			.select('*')
			.eq('auth_id', authUser.id)
		if (userError) return logger.fatalError(ErrorCodes.internal_server_error, userError)
		if (!userData || userData.length === 0) return logger.fatalError(ErrorCodes.user_not_found, 'User not found.')
		const user = userData[0]

		/** Prepare and return meta-transaction data for user sign it */
		if(promptId && !from && !functionSignature && !nonce && !sig) {
			logger.debug('Prepare meta-transaction...')

			const data = await processPreparePayment({ promptId, user, logger })
			if (!data) return logger.fatalError(ErrorCodes.blockchain_failed, 'Cannot prepare payment.')

			return new Response(
				JSON.stringify(data),
				{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
			)
		}

		/** Execute meta-transaction & return transaction (database type) */
		else {
			logger.debug('Execute meta-transaction...')

			if (!from) return logger.fatalWarn(ErrorCodes.bad_request, 'from is required.')
			if (!functionSignature) return logger.fatalWarn(ErrorCodes.bad_request, 'functionSignature is required.')
			if (!nonce) return logger.fatalWarn(ErrorCodes.bad_request, 'nonce is required.')
			if (!sig) return logger.fatalWarn(ErrorCodes.bad_request, 'sig is required.')

			const tx = await processPayment({ promptId, from, functionSignature, nonce, sig, user, logger })
			if (!tx) return logger.fatalError(ErrorCodes.blockchain_failed, 'Cannot process payment.')
			logger.success(`Payment transaction ${tx.hash?.toLowerCase()} is sent.`)

			return new Response(
				JSON.stringify(tx),
				{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
			)
		}
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
