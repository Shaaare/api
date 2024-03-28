import Stripe from 'npm:stripe@14.19.0'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { handleRedactedUser, validateEvent } from '../kyc-verification-session/stripe.ts'
import { makeStripeClientProvider } from '../kyc-verification-session/stripe.ts'
import { kycEventProcessing } from '../kyc-verification-session/kyc-processing.ts'
import { kycEventVerifiedProcessing } from '../kyc-verification-session/kyc-processing.ts'
import { DeletionReason } from '../utils/types/common-types.ts'
import { Json } from '../utils/database/types/database.types.ts'

const KYC_MAX_POSTS_PER_DAY = parseInt(Deno.env.get('KYC_MAX_POSTS_PER_DAY') || '5')

Deno.serve(async (req: Request) => {
	const logger = new Logger()
	logger.debug('Start `kyc-identity-verification` EF')

	try {
		const signature = req.headers.get('stripe-signature')
		if (!signature) return logger.fatalError(ErrorCodes.bad_request, 'Missing stripe signature.')
		const rawBody = await req.text()
		if (!rawBody || rawBody.length === 0) return logger.fatalError(ErrorCodes.bad_request, 'Missing body of event.')

		/** Extract the event and verify his signature */
		const stripe = makeStripeClientProvider()
		const event = await validateEvent(rawBody, signature, stripe)
		logger.debug({ event })
		if (!event || !event.data || !event.data.object) return logger.fatalError(ErrorCodes.bad_request, 'Invalid event.')
		const verificationSession = event.data.object as Stripe.Identity.VerificationSession

		/** Verify the user */
		const { userId } = verificationSession.metadata // we can access to rewardAddress too
		const userDbResponse = await supabaseService.from('user').select().eq('id', userId)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, `User ${userId} not found.`)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_select_failed, `User ${userId} not found.`)
		const user = userDbResponse.data[0]

		/** Get the KYC entry of the user */
		const kycDbResponse = await supabaseService.from('kyc').select().eq('user_id', user.id)
		if (!kycDbResponse) return logger.fatalError(ErrorCodes.kyc_not_found, `KYC of user ${user.id} not found.`)
		if (kycDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycDbResponse.error)
		if (!kycDbResponse.data || kycDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_not_found, `KYC of user ${user.id} not found.`)
		const kyc = kycDbResponse.data[0]

		/** Save KYC event */
		const kycUpdateResponse = await supabaseService
			.from('kyc')
			.update({
				stripe_response: event as unknown as Json,
			})
			.eq('id', kyc.id)
			.select()
		if (kycUpdateResponse && kycUpdateResponse.error) logger.error(ErrorCodes.kyc_update_failed, kycUpdateResponse.error)
		if (!kycUpdateResponse || !kycUpdateResponse.data || kycUpdateResponse.data.length === 0) logger.error(ErrorCodes.kyc_update_failed, `Failed to save Stripe response from kyc ${kyc.id} of user ${user.id}.`)

		/** Handle the Stripe event */
		const data = kycEventProcessing({ event, kyc })

		/** If document is valid */
		if (data.status === 'verified') {
			logger.debug(`Event KYC for user ${user.id} is verified.`)
			const verifiedData = await kycEventVerifiedProcessing({ session_id: data.session_id, user, logger })

			/** Update KYC  */
			const kycUpdateDbResponse = await supabaseService.from('kyc').update({
				status: verifiedData.status,
				fingerprint: verifiedData.fingerprint,
				retries: data.retries,
				last_error: data.last_error,
			}).eq('user_id', user.id).select()
			if (!kycUpdateDbResponse) return logger.fatalError(ErrorCodes.kyc_update_failed, 'Failed to update kyc.')
			if (kycUpdateDbResponse.error) return logger.fatalError(ErrorCodes.kyc_update_failed, kycUpdateDbResponse.error)
			if (!kycUpdateDbResponse.data || kycUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_update_failed, 'Failed to update kyc.')
			logger.info(`User ${user.id} KYC updated with status ${verifiedData.status}.`)

			/** Update user if KYC event is duplicate */
			if(verifiedData.status === 'duplicate'){
				const userUpdateDbResponse = await supabaseService
					.from('user')
					.update({
						deletion_reason: [DeletionReason.kyc_is_duplicate],
						deletion_time: new Date().toISOString(),
						account_status: 'deleted',
					})
					.eq('id', user.id)
					.select()
				if (!userUpdateDbResponse) return logger.fatalError(ErrorCodes.user_update_failed, `Failed to update user ${user.id}.`)
				if (userUpdateDbResponse.error) return logger.fatalError(ErrorCodes.user_update_failed, userUpdateDbResponse.error)
				if (!userUpdateDbResponse.data || userUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, `Failed to update user ${user.id}.`)
				return logger.fatalError(ErrorCodes.kyc_duplicate,`User ${user.id} KYC has been marked as ${verifiedData.status}.`)
			}

			/** Success */
			if (verifiedData.status === 'verified') {
				/** Update user if KYC event is verified */
				const userUpdateDbResponse = await supabaseService
					.from('user')
					.update({
						max_posts_per_day: KYC_MAX_POSTS_PER_DAY,
					})
					.eq('id', user.id)
					.select()
				if (userUpdateDbResponse && userUpdateDbResponse.error) return logger.fatalError(ErrorCodes.user_update_failed, userUpdateDbResponse.error)
				if (!userUpdateDbResponse || !userUpdateDbResponse.data || userUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, `Failed to update user ${user.id}.`)
				logger.info(`User ${user.id} max_posts_per_day setted at ${KYC_MAX_POSTS_PER_DAY}.`)
				logger.success(`User ${user.id} is verified.`)
			}

			/** Fail */
			else logger.error(ErrorCodes.kyc_bad_user_input, `User ${user.id} KYC status is ${verifiedData.status}.`)
		}

		/** If document is redacted */
		else if(data.status === 'redacted') {
			/** Handle redact */
			logger.warn(ErrorCodes.kyc_redacted, `User ${user.id} will be redact.`)
			try {
				await handleRedactedUser(data.session_id)
			} catch (e) {
				return logger.fatalError(ErrorCodes.stripe_redact_failed, e)
			}

			/** Update KYC */
			const kycUpdateDbReponse = await supabaseService.from('kyc').update({
				status: data.status,
				retries: data.retries,
				last_error: data.last_error,
			}).eq('id', user.id).select()
			if (!kycUpdateDbReponse) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update kyc of user ${user.id}.`)
			if (kycUpdateDbReponse.error) return logger.fatalError(ErrorCodes.kyc_update_failed, kycUpdateDbReponse.error)
			if (!kycUpdateDbReponse.data || kycUpdateDbReponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update kyc of user ${user.id}.`)
			return logger.fatalError(ErrorCodes.kyc_duplicate, `User ${user.id} KYC is ${data.status}.`)

		}

		/** If document !== valid | redacted */
		else {
			const kycUpdateDbReponse = await supabaseService.from('kyc').update({
				status: data.status,
				retries: data.retries,
				last_error: data.last_error,
			}).eq('user_id', user.id).select()
			if (!kycUpdateDbReponse) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update kyc of user ${user.id}.`)
			if (kycUpdateDbReponse.error) return logger.fatalError(ErrorCodes.kyc_update_failed, kycUpdateDbReponse.error)
			if (!kycUpdateDbReponse.data || kycUpdateDbReponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update kyc of user ${user.id}.`)
			logger.success(`User ${user.id} KYC status is ${data.status}.`)
		}

		return new Response(JSON.stringify('ok'), { headers: { 'Content-Type': 'application/json' } })
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
