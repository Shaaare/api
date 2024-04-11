import { User } from 'npm:@supabase/supabase-js@2.39.7'
import Stripe from 'npm:stripe@14.19.0'
import { createUserClient, getAuthUser, supabaseService } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { KycRecord } from '../utils/types/common-types.ts'
import { STRIPE_API_VERSION, stripeClient } from '../utils/stripe/stripe-client.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `kyc-verification-session` EF')

	try {
		/** Translations */
		const i18n = i18nInitializer()
		const MSG_AUTH_FAILED = i18n.t('user.auth-failed')


		/** Authenticate user */
		let authUser: User
		const supabase = createUserClient(req)
		if (!supabase) return logger.fatalError(ErrorCodes.unauthorized, MSG_AUTH_FAILED)
		try {
			authUser = await getAuthUser(supabase, req, i18n)
		} catch (e) {
			return logger.fatalError(ErrorCodes.unauthorized, e)
		}

		/** User data */
		const userDbResponse = await supabase.from('user').select().eq('auth_id', authUser.id)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.user_not_found, `User ${authUser.id} not found.`)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.user_not_found, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_not_found, `User ${authUser.id} not found.`)
		const user = userDbResponse.data[0]

		/** KYC data */
		let userKyc: KycRecord | undefined
		const kycResponse = await supabase.from('kyc').select().eq('user_id', user.id)
		if (kycResponse && kycResponse.error) return logger.fatalError(ErrorCodes.kyc_not_found, kycResponse.error)
		if (kycResponse && kycResponse.data && kycResponse.data.length > 0) {
			userKyc = kycResponse.data[0]
			logger.debug(`User ${user.id} has KYC id ${userKyc.id}.`)
		}

		/** USE_CASE_1 User do not have KYC entry */
		if (!userKyc) {
			/** Get the user wallet */
			const userWalletResponse = await supabase.from('wallet').select().eq('user_id', user.id)
			if (userWalletResponse && userWalletResponse.error) return logger.fatalError(ErrorCodes.wallet_not_found, userWalletResponse.error)
			if (!userWalletResponse || !userWalletResponse.data || userWalletResponse.data.length === 0)
				return logger.fatalError(ErrorCodes.wallet_not_found, `Wallet of user ${user.id} not found.`)
			const wallet = userWalletResponse.data[0]

			/** Create a new user kyc verification session */
			let verificationSession: Stripe.Identity.VerificationSession
			try {
				verificationSession = await stripeClient.identity.verificationSessions.create({
					type: 'document',
					metadata: {
						userId: user.id,
						walletAddress: wallet.address,
					},
				})
			} catch (e) {
				return logger.fatalError(ErrorCodes.stripe_session_failed, e)
			}

			/** Save verification session */
			const insertResponse = await supabaseService
				.from('kyc')
				.insert({
					user_id: user.id,
					session_id: verificationSession.id,
					status: 'requires_input',
					retries: 0,
				})
				.eq('user_id', user.id)
				.select()
			if (!insertResponse) {
				return logger.fatalError(ErrorCodes.kyc_create_failed, `Failed to create KYC entry for user ${user.id}.`)
			}
			if (insertResponse.error) return logger.fatalError(ErrorCodes.kyc_create_failed, insertResponse.error)
			logger.info(`User ${user.id} KYC entry have been created.`)

			/** Create ephemeralKey */
			let ephemeralKey: Stripe.EphemeralKey
			try {
				ephemeralKey = await stripeClient.ephemeralKeys.create(
					{ verification_session: verificationSession.id },
					{
						apiVersion: STRIPE_API_VERSION,
					},
				)
			} catch (e) {
				return logger.fatalError(ErrorCodes.stripe_create_ephemeral_key_failed, e)
			}
			logger.success(`Ephemeral key for user ${user.id} has been generated.`)

			/** Response  */
			return new Response(
				JSON.stringify({
					verificationSessionId: verificationSession.id,
					ephemeralKey: ephemeralKey.secret,
				}),
				{
					headers: { 'Content-Type': 'application/json' },
				},
			)
		}

		/** USE_CASE_2 */
		else if (userKyc.status === 'redacted') return logger.fatalError(ErrorCodes.kyc_redacted, `KYC session of user ${user.id} is redacted.`)

		/** USE_CASE_3 */
		else if (userKyc.status === 'duplicate') return logger.fatalError(ErrorCodes.kyc_duplicate, `KYC session of user ${user.id} is duplicate.`)

		/** USE_CASE_4 KYC successfull */
		else if (userKyc.status === 'verified') {
			/** Return empty ephemeralKey */
			return new Response(
				JSON.stringify({
					verificationSessionId: userKyc.session_id,
					ephemeralKey: '',
				}),
				{
					headers: { 'Content-Type': 'application/json' },
				},
			)
		}

		/** USE_CASE_3 User have a KYC with status 'requires_input' or 'processing' or 'bad_user_input' */
		else {
			/** Create ephemeralKey */
			let ephemeralKey: Stripe.EphemeralKey
			try {
				ephemeralKey = await stripeClient.ephemeralKeys.create(
					{ verification_session: userKyc.session_id },
					{
						apiVersion: STRIPE_API_VERSION,
					},
				)
			} catch (e) {
				return logger.fatalError(ErrorCodes.stripe_create_ephemeral_key_failed, e)
			}
			logger.success(`Ephemeral key of user ${user.id} has generated.`)

			/** Return ephemeral key */
			return new Response(
				JSON.stringify({
					verificationSessionId: userKyc.session_id,
					ephemeralKey: ephemeralKey.secret,
				}),
				{
					headers: { 'Content-Type': 'application/json' },
				},
			)
		}
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
