import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { handleRedactedUser, handleStripeEvent, handleVerifiedUser, validateEvent } from '../verification-session/stripe.ts'
import Stripe from 'npm:stripe@14.19.0'
import MSG from '../utils/i18n/locales/en.json' with { type: 'json' }

Deno.serve(async (req: Request) => {
	const logger = new Logger()
	logger.debug('Start `identity-verification` EF')
	
	const MSG_USER_NOT_FOUND = MSG.user['user-not-found']
	try {
		const signature = req.headers.get('stripe-signature')
		if (!signature) return logger.fatalError(ErrorCodes.bad_request, 'Missing stripe signature')
		const rawBody = await req.text()
		if (!rawBody || rawBody.length === 0) return logger.fatalError(ErrorCodes.bad_request, 'Missing body of event')

		/** Extract the event and verify his signature */
		const eventResponse = await validateEvent(rawBody, signature, logger)
		if(eventResponse instanceof Response) return eventResponse
		const extractedSession = eventResponse.data.object as Stripe.Identity.VerificationSession
		const { userId } = extractedSession.metadata // we can access to rewardAddress too
		const lastError = extractedSession.last_error
		console.log('extractedSession 😃🤣', extractedSession)

		/** Verify the user */

		// Get user id from the event
		const userDbResponse = await supabaseService.from('user').select().eq('id', userId)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0)
			return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		const foundedUser = userDbResponse.data[0]
		console.log('foundedUser 😃', foundedUser)
		// Get the kyc entry of the user
		const kycDbResponse = await supabaseService.from('kyc').select().eq('user_id', foundedUser.id)
		if (kycDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycDbResponse.error)
		if (!kycDbResponse.data || kycDbResponse.data.length === 0) return logger.fatalError(
			ErrorCodes.bad_request,
			`User ${foundedUser.id} do not start the validation process`
		)
		const foundedKyc = kycDbResponse.data[0]

		/** Handle the event */
		const updatedUserKyc = handleStripeEvent(eventResponse, foundedKyc, lastError)
		if (updatedUserKyc.status === 'verified') {
			const handleVerifiedUserResponse = await handleVerifiedUser(logger, updatedUserKyc, foundedUser )
			// 1 Update KYC 
			const kycUpdateDbReponse = await supabaseService.from('kyc').update({
				...updatedUserKyc,
				status: handleVerifiedUserResponse.status,
				fingerprint: handleVerifiedUserResponse.fingerprint,
			}).eq('id', foundedUser.id).select()
			if (!kycUpdateDbReponse) return logger.fatalError(ErrorCodes.db_select_failed, 'Failed to update kyc.')
			if (kycUpdateDbReponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycUpdateDbReponse.error)
			if (kycUpdateDbReponse.data && kycUpdateDbReponse.data.length === 1)
				logger.info(`Successfull update KYC of user ${foundedUser.id} with status ${handleVerifiedUserResponse.status}`)

			// 2 Update user if duplicate
			if(handleVerifiedUserResponse.deletion_time){
				const userUpdateDbResponse = await supabaseService.from('user').update({
					deletion_time: handleVerifiedUserResponse.deletion_time.toString(),
					deletion_reason: handleVerifiedUserResponse.deletion_reason,
				}).eq('id', foundedUser.id).select()
				if (!userUpdateDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, 'Failed to update kyc.')
				if (userUpdateDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userUpdateDbResponse.error)
				if (userUpdateDbResponse.data && userUpdateDbResponse.data.length === 1)
					return logger.fatalError(ErrorCodes.kyc_status_duplicated,`User ${foundedUser.id} KYC has been marked as duplicate with status ${handleVerifiedUserResponse.status}`)
			}

			// Success
			logger.success(`User ${foundedUser.id} is verified.`)
		}

		if(updatedUserKyc.status === 'redacted'){
			/** Handle redact */
			logger.warn(ErrorCodes.kyc_status_redacted, `User ${foundedUser.id} will be redact.`)
			await handleRedactedUser(updatedUserKyc.sessionId)
			// Update KYC 
			const kycUpdateDbReponse = await supabaseService.from('kyc').update({
				...updatedUserKyc,
			}).eq('id', foundedUser.id).select()
			if (!kycUpdateDbReponse) return logger.fatalError(ErrorCodes.db_select_failed, 'Failed to update kyc.')
			if (kycUpdateDbReponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycUpdateDbReponse.error)
			if (kycUpdateDbReponse.data && kycUpdateDbReponse.data.length === 1)
				return logger.fatalWarn(ErrorCodes.kyc_status_duplicated,`Successfull update KYC of user ${foundedUser.id} with status ${updatedUserKyc.status}`)

		}
		return new Response(JSON.stringify('data'), { headers: { 'Content-Type': 'application/json' } })
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})



/* To invoke locally:

  1. Run `supabase start` (see: https://supabase.com/docs/reference/cli/supabase-start)
  2. Make an HTTP request:

  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/identity-verification' \
    --header 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0' \
    --header 'Content-Type: application/json' \
    --data '{"name":"Functions"}'

*/
