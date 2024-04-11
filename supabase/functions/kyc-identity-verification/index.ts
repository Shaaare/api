import Stripe from 'npm:stripe@14.19.0'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { kycEventProcessing } from '../kyc-verification-session/kyc-processing.ts'
import { DeletionReason, KycStatus } from '../utils/types/common-types.ts'
import { Json } from '../utils/database/types/database.types.ts'
import { stripeClient } from '../utils/stripe/stripe-client.ts'
import { genFingerprint } from '../utils/functions/gen-fingerprint.ts'
import { retrieveDob } from '../utils/stripe/stripe-sensitive-data.ts'

const KYC_MAX_POSTS_PER_DAY = parseInt(Deno.env.get('KYC_MAX_POSTS_PER_DAY') || '5')
const STRIPE_IDENTITY_WEBHOOK_SECRET = Deno.env.get('STRIPE_IDENTITY_WEBHOOK_SECRET') || ''

Deno.serve(async (req: Request) => {
	const logger = new Logger()
	logger.debug('Start `kyc-identity-verification` EF')

	try {
		const signature = req.headers.get('stripe-signature')
		if (!signature) return logger.fatalError(ErrorCodes.bad_request, 'Missing Stripe signature.')
		const rawBody = await req.text()
		if (!rawBody || rawBody.length === 0) return logger.fatalError(ErrorCodes.bad_request, 'Missing body of event.')

		/** Extract the event and verify his signature */
		const event = await stripeClient.webhooks.constructEventAsync(rawBody, signature, STRIPE_IDENTITY_WEBHOOK_SECRET)
		logger.debug({ event })
		if (!event || !event.data || !event.data.object) return logger.fatalError(ErrorCodes.bad_request, 'Invalid event.')
		const verificationSession = event.data.object as Stripe.Identity.VerificationSession
		if (!verificationSession.metadata) return logger.fatalError(ErrorCodes.bad_request, 'Missing metadata in event.')
		const { userId } = verificationSession.metadata // we can access to rewardAddress too
		if (!userId) return logger.fatalError(ErrorCodes.bad_request, 'Missing user id in metadata.')

		/** Save KYC event */
		const kycUpdateResponse = await supabaseService
			.from('kyc')
			.update({
				stripe_response: [event as unknown as Json],
			})
			.eq('user_id', userId)
			.select()
		if (kycUpdateResponse && kycUpdateResponse.error) return logger.fatalError(ErrorCodes.kyc_update_failed, kycUpdateResponse.error)
		if (!kycUpdateResponse || !kycUpdateResponse.data || kycUpdateResponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to save Stripe webhook event from KYC of user ${userId}.`)
		const kyc = kycUpdateResponse.data[0]
		logger.debug(`User ${userId} | KYC ${kyc.id} updated with Stripe webhook event.`)

		/** Handle the Stripe event */
		const data = kycEventProcessing({ event, kyc })
		logger.debug({ data })

		/** If document is valid */
		if (data.status === 'verified') {

			/** Verification session data */
			const verificationSession = await stripeClient.identity.verificationSessions.retrieve(
				data.session_id,
			)
			logger.debug({ verificationSession })
			if (!verificationSession.last_verification_report) return logger.fatalError(ErrorCodes.stripe_retrieve_data_failed, 'Verification report not found.')
			const { metadata } = verificationSession
			if (!metadata) return logger.fatalError(ErrorCodes.stripe_retrieve_data_failed, 'Metadata not found.')
			if (metadata.userId !== userId) return logger.fatalError(ErrorCodes.stripe_retrieve_data_failed, `Bad user id in metadata: ${metadata.userId}.`)

			/** Save KYC verification session */
			await supabaseService
				.from('kyc')
				.update({
					stripe_response: [
						event as unknown as Json,
						verificationSession as unknown as Json,
					],
				})
				.eq('user_id', userId)
				.select()


			/** Verification report data */
			const verificationReport = await stripeClient.identity.verificationReports.retrieve(verificationSession.last_verification_report as string)
			logger.debug({ verificationReport })
			if (!verificationReport.document) return logger.fatalError(ErrorCodes.stripe_retrieve_data_failed, 'Document not found.')
			const { last_name, first_name } = verificationReport.document
			if (!last_name) return logger.fatalError(ErrorCodes.stripe_retrieve_data_failed, `last_name not found in verification report.`)
			if (!first_name) return logger.fatalError(ErrorCodes.stripe_retrieve_data_failed, 'first_name not found in verification report.')

			/** Save KYC verification report */
			await supabaseService
				.from('kyc')
				.update({
					stripe_response: [
						event as unknown as Json,
						verificationSession as unknown as Json,
						verificationReport as unknown as Json,
					],
				})
				.eq('user_id', userId)
				.select()

			/** Date of birthday */
			let dob: Stripe.Identity.VerificationSession.VerifiedOutputs.Dob
			try {
				dob = await retrieveDob(data.session_id, logger)
			} catch (e) {
				return logger.fatalError(ErrorCodes.stripe_retrieve_data_failed, e)
			}
			logger.debug(`DOB: ${dob}`)

			/** Save KYC verification report */
			await supabaseService
				.from('kyc')
				.update({
					stripe_response: [
								event as unknown as Json,
								verificationSession as unknown as Json,
								verificationReport as unknown as Json,
								dob as unknown as Json,
					],
				})
				.eq('user_id', userId)
				.select()

			/** Fingerprint */
			const fingerprint: string = await genFingerprint({ first_name, last_name, dob })
			logger.debug(`User ${userId} fingerprint: ${fingerprint}`)

			/** Verify if fingerprint already exist */
			let isUniqueFingerprint: boolean = true
			const fingerrintFinded = await supabaseService
				.from('kyc')
				.select('fingerprint')
				.eq('fingerprint', fingerprint)
			if (fingerrintFinded && fingerrintFinded.data && fingerrintFinded.data.length > 0){
				isUniqueFingerprint = false
			}

			let status: KycStatus = data.status
			if (!isUniqueFingerprint) status = 'duplicate'
			logger.debug(`User ${userId} KYC status: ${status}`)

			/** Success */
			if(status === 'verified'){
				/** Update successed KYC  */
				const kycUpdateDbResponse = await supabaseService.from('kyc').update({
					status,
					fingerprint,
					retries: data.retries,
					last_error: data.last_error,
				}).eq('user_id', userId).select()
				if (!kycUpdateDbResponse) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update KYC of user ${userId} with status ${status}.`)
				if (kycUpdateDbResponse.error) return logger.fatalError(ErrorCodes.kyc_update_failed, kycUpdateDbResponse.error)
				if (!kycUpdateDbResponse.data || kycUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update KYC of user ${userId} with status ${status}.`)
				logger.info(`User ${userId} KYC updated with status: ${status}`)

				/** Update user if KYC event is verified */
				const userUpdateDbResponse = await supabaseService
					.from('user')
					.update({
						max_posts_per_day: KYC_MAX_POSTS_PER_DAY,
					})
					.eq('id', userId)
					.select()
				if (userUpdateDbResponse && userUpdateDbResponse.error) return logger.fatalError(ErrorCodes.user_update_failed, userUpdateDbResponse.error)
				if (!userUpdateDbResponse || !userUpdateDbResponse.data || userUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, `Failed to update 'max_posts_per_day' field from user ${userId}.`)
				logger.success(`User ${userId} is verified.`)
			}

			/** Update user if KYC event is duplicate */
			else if(status === 'duplicate'){
				/** Update duplicate status KYC  */
				const kycUpdateDbResponse = await supabaseService.from('kyc').update({
					status,
					retries: data.retries,
					last_error: data.last_error,
				}).eq('user_id', userId).select()
				if (!kycUpdateDbResponse) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update KYC of user ${userId} with status ${status}.`)
				if (kycUpdateDbResponse.error) return logger.fatalError(ErrorCodes.kyc_update_failed, kycUpdateDbResponse.error)
				if (!kycUpdateDbResponse.data || kycUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update KYC of user ${userId} with status ${status}.`)
				logger.error(ErrorCodes.kyc_duplicate,`User ${userId} KYC has been marked as ${status}.`)

				/** Initialize user deletion */
				const userUpdateDbResponse = await supabaseService
					.from('user')
					.update({
						deletion_reason: [DeletionReason.kyc_is_duplicate],
						deletion_time: new Date().toISOString(),
						account_status: 'deleted',
					})
					.eq('id', userId)
					.select()
				if (!userUpdateDbResponse) return logger.fatalError(ErrorCodes.user_update_failed, `Failed to update user ${userId} for deletion initialization.`)
				if (userUpdateDbResponse.error) return logger.fatalError(ErrorCodes.user_update_failed, userUpdateDbResponse.error)
				if (!userUpdateDbResponse.data || userUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, `Failed to update user ${userId} for deletion initialization.`)
				return logger.fatalError(ErrorCodes.kyc_duplicate,`User ${userId} deletion is initialized.`)
			}

			/** Fail */
			else logger.error(ErrorCodes.kyc_bad_user_input, `User ${userId} KYC status is ${status}.`)
		}

		/** If document is redacted */
		else if(data.status === 'redacted') {
			/** Handle redact */
			logger.warn(ErrorCodes.kyc_redacted, `User ${userId} will be redact.`)
			try {
				await stripeClient.identity.verificationSessions.redact(data.session_id)
			} catch (e) {
				return logger.fatalError(ErrorCodes.stripe_redact_failed, e)
			}

			/** Update KYC */
			const kycUpdateDbReponse = await supabaseService.from('kyc').update({
				status: data.status,
				retries: data.retries,
				last_error: data.last_error,
			}).eq('id', userId).select()
			if (!kycUpdateDbReponse) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update KYC of user ${userId} with status ${data.status}.`)
			if (kycUpdateDbReponse.error) return logger.fatalError(ErrorCodes.kyc_update_failed, kycUpdateDbReponse.error)
			if (!kycUpdateDbReponse.data || kycUpdateDbReponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update KYC of user ${userId} with status ${data.status}.`)
			return logger.fatalError(ErrorCodes.kyc_duplicate, `User ${userId} KYC is ${data.status}.`)

		}

		/** If document !== valid | redacted */
		else {
			const kycUpdateDbReponse = await supabaseService.from('kyc').update({
				status: data.status,
				retries: data.retries,
				last_error: data.last_error,
			}).eq('user_id', userId).select()
			if (!kycUpdateDbReponse) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update KYC of user ${userId} with status ${data.status}.`)
			if (kycUpdateDbReponse.error) return logger.fatalError(ErrorCodes.kyc_update_failed, kycUpdateDbReponse.error)
			if (!kycUpdateDbReponse.data || kycUpdateDbReponse.data.length === 0) return logger.fatalError(ErrorCodes.kyc_update_failed, `Failed to update KYC of user ${userId} with status ${data.status}.`)
			logger.success(`User ${userId} KYC status is ${data.status}.`)
		}

		return new Response(JSON.stringify('ok'), { headers: { 'Content-Type': 'application/json' } })
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
