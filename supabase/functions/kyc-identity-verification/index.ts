import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { handleRedactedUser, handleStripeEvent, handleVerifiedUser, validateEvent } from '../kyc-verification-session/stripe.ts'
import Stripe from 'npm:stripe@14.19.0'
import MSG from '../utils/i18n/locales/en.json' with { type: 'json' }

Deno.serve(async (req: Request) => {
	const logger = new Logger()
	logger.debug('Start `kyc-identity-verification` EF')
	
	const MSG_USER_NOT_FOUND = MSG.user['user-not-found']
	try {
		const signature = req.headers.get('stripe-signature')
		if (!signature) return logger.fatalError(ErrorCodes.bad_request, 'Missing stripe signature.')
		const rawBody = await req.text()
		if (!rawBody || rawBody.length === 0) return logger.fatalError(ErrorCodes.bad_request, 'Missing body of event.')

		/** Extract the event and verify his signature */
		const validateEventResponse = await validateEvent(rawBody, signature)
		if (!validateEventResponse) return logger.fatalError(ErrorCodes.bad_request, 'Invalid event.')
		logger.debug({ validateEventResponse })
		const extractedSession = validateEventResponse.data.object as Stripe.Identity.VerificationSession
		// Get user id from the event
		const { userId } = extractedSession.metadata // we can access to rewardAddress too
		const lastError = extractedSession.last_error

		/** Verify the user */
		const userDbResponse = await supabaseService.from('user').select().eq('id', userId)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0)
			return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		const foundedUser = userDbResponse.data[0]

		/** Get the KYC entry of the user*/
		const kycDbResponse = await supabaseService.from('kyc').select().eq('user_id', foundedUser.id)
		if (kycDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycDbResponse.error)
		if (!kycDbResponse.data || kycDbResponse.data.length === 0) return logger.fatalError(
			ErrorCodes.bad_request,
			`User ${foundedUser.id} do not start the validation process.`
		)
		const foundedKyc = kycDbResponse.data[0]

		/** Handle the Stripe event */
		const handleStripeEventResponse = handleStripeEvent(validateEventResponse, foundedKyc, lastError)
		/** If document is valid */
		if (handleStripeEventResponse.status === 'verified') {
			const handleVerifiedUserResponse = await handleVerifiedUser(logger, handleStripeEventResponse.session_id, foundedUser )
			
			// 1 Update KYC 
			const kycUpdateDbResponse = await supabaseService.from('kyc').update({
				status: handleVerifiedUserResponse.status,
				fingerprint: handleVerifiedUserResponse.fingerprint,
				retries: handleStripeEventResponse.retries,
				last_error: handleStripeEventResponse.last_error,
			}).eq('user_id', foundedUser.id).select()
			if (!kycUpdateDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, 'Failed to update kyc.')
			if (kycUpdateDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycUpdateDbResponse.error)
			if (kycUpdateDbResponse.data && kycUpdateDbResponse.data.length === 1)
				logger.info(`Successfull update KYC of user ${foundedUser.id} with status ${handleVerifiedUserResponse.status}.`)

			// 2 Update user if duplicate
			if(handleVerifiedUserResponse.status === 'duplicate'){
				const userUpdateDbResponse = await supabaseService.from('user').update({
					deletion_reason: 'user try to use a duplicate identity document',
					deletion_time: new Date().toISOString(),
					account_status: 'deleted'
				}).eq('id', foundedUser.id).select()
				if (!userUpdateDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, 'Failed to update kyc.')
				if (userUpdateDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userUpdateDbResponse.error)
				if (userUpdateDbResponse.data && userUpdateDbResponse.data.length === 1)
					return logger.fatalWarn(ErrorCodes.kyc_status_duplicated,`User ${foundedUser.id} KYC has been marked as duplicate with status ${handleVerifiedUserResponse.status}.`)
			}
			// Success
			if (handleVerifiedUserResponse.status === 'verified') {
				logger.success(`User ${foundedUser.id} is verified.`)
			}
		}

		if(handleStripeEventResponse.status === 'redacted'){
			/** Handle redact */
			logger.warn(ErrorCodes.kyc_status_redacted, `User ${foundedUser.id} will be redact.`)
			await handleRedactedUser(handleStripeEventResponse.session_id)
			// Update KYC 
			const kycUpdateDbReponse = await supabaseService.from('kyc').update({
				status: handleStripeEventResponse.status,
				retries: handleStripeEventResponse.retries,
				last_error: handleStripeEventResponse.last_error,
			}).eq('id', foundedUser.id).select()
			if (!kycUpdateDbReponse) return logger.fatalError(ErrorCodes.db_select_failed, 'Failed to update kyc.')
			if (kycUpdateDbReponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycUpdateDbReponse.error)
			if (kycUpdateDbReponse.data && kycUpdateDbReponse.data.length === 1)
				return logger.fatalWarn(ErrorCodes.kyc_status_duplicated,`Successfull update KYC of user ${foundedUser.id} with status ${handleStripeEventResponse.status}.`)

		}else{
			const kycUpdateDbReponse = await supabaseService.from('kyc').update({
				status: handleStripeEventResponse.status,
				retries: handleStripeEventResponse.retries,
				last_error: handleStripeEventResponse.last_error,
			}).eq('user_id', foundedUser.id).select()
			if (!kycUpdateDbReponse) return logger.fatalError(ErrorCodes.db_select_failed, 'Failed to update kyc.')
			if (kycUpdateDbReponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycUpdateDbReponse.error)
			if (kycUpdateDbReponse.data && kycUpdateDbReponse.data.length === 1)
				logger.info(`Update KYC of user ${foundedUser.id} with status ${handleStripeEventResponse.status}`)
		}
		return new Response(JSON.stringify('data'), { headers: { 'Content-Type': 'application/json' } })
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
