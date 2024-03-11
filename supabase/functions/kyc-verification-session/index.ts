import { createUserClient, getAuthUser, supabaseService } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { User } from 'npm:@supabase/supabase-js@2.39.7'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { genFingerprintFromRecord } from './fingerprint.ts'
import { createEphemeralKey, createStripeSession } from './stripe.ts'

Deno.serve(async (req) => {
	const logger = new Logger()

	logger.debug('Start `kyc-verification-session` EF')

	/** Translations */
	const i18n = i18nInitializer()
	const MSG_AUTH_FAILED = i18n.t('user.auth-failed')
	const MSG_USER_NOT_FOUND = i18n.t('user.not-found')
	const MSG_KYC_SESSION_REDACTED = i18n.t('kyc.session-redacted')
	const MSG_KYC_SESSION_DUPLICATE = i18n.t('kyc.session-duplicate')
	const MSG_KYC_INSERT_FAILED = i18n.t('kyc.insert-failed')
	const MSG_USER_WALLET_NOT_FOUND = i18n.t('wallet.user-wallet-not-found')
	try {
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
		if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0)
			return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		const user = userDbResponse.data[0]

		/** KYC data */
		const kycDbResponse = await supabase.from('kyc').select().eq('user_id', user.id)
		if (kycDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycDbResponse.error)

		/** USE_CASE_1 User do not have KYC entry */
		if (!kycDbResponse.data || kycDbResponse.data.length === 0) {
			/** Create user fingerprint */
			const fingerprint = await genFingerprintFromRecord(user, logger)

			/** Check if user fingerprint is a duplicate */
			const foundedSimilarFingerprint = await supabaseService.from('kyc').select().eq('fingerprint', fingerprint)
			if (foundedSimilarFingerprint.error)
				return logger.fatalError(ErrorCodes.db_select_failed, foundedSimilarFingerprint.error)
			if (foundedSimilarFingerprint && foundedSimilarFingerprint.data.length > 0) {
				return logger.fatalError(
					ErrorCodes.bad_request,
					`User ${user.id} attempt to create a session with same data as user ${foundedSimilarFingerprint.data[0].id}`,
				)
			}

			/** Get the user wallet */
			const userWalletResponse = await supabase.from('wallet').select().eq('user_id', user.id)
			if (!userWalletResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_WALLET_NOT_FOUND)
			if (userWalletResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userWalletResponse.error)
			if (!userWalletResponse.data || userWalletResponse.data.length === 0)
				return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_WALLET_NOT_FOUND)
			const wallet = userWalletResponse.data[0]

			/** Create a new kyc session with the fingerprint */
			const result = await createStripeSession(user.id, wallet.address, logger)
			const createdVerificationSessionId = result.id
			const insertResponse = await supabase
				.from('kyc')
				.insert({
					user_id: user.id,
					fingerprint,
					session_id: createdVerificationSessionId,
					status: 'requires_input',
					retries: 0,
				})
				.eq('user_id', user.id)
				.select()
			if (!insertResponse) {
				logger.error(ErrorCodes.db_update_failed, `Failed to create kyc entry for user ${user.id}.`)
				return logger.fatalError(ErrorCodes.db_update_failed, MSG_KYC_INSERT_FAILED)
			}
			if (insertResponse.error) {
				logger.error(ErrorCodes.db_update_failed, insertResponse.error)
				return logger.fatalError(ErrorCodes.db_update_failed, MSG_KYC_INSERT_FAILED)
			}
			logger.success(`User ${user.id} kyc entry have been created.`)

			/** Create ephemeralKey */
			const ephemeralKey = await createEphemeralKey(createdVerificationSessionId, user.id, logger)
			logger.info(`Generate ephemeral key of user ${user.id}`)
			return new Response(
				JSON.stringify({
					verificationSessionId: createdVerificationSessionId,
					ephemeralKey: ephemeralKey.secret,
				}),
				{
					headers: { 'Content-Type': 'application/json' },
				},
			)
		}
		
		/** USE_CASE_2 User have a complete KYC entry */
		const userKyc = kycDbResponse.data[0]
		logger.debug(`User ${user.id} have KYC id ${userKyc.id}.`)

		if (userKyc.status === 'redacted') return logger.fatalError(ErrorCodes.kyc_status_redacted, MSG_KYC_SESSION_REDACTED)
		if (userKyc.status === 'duplicate') return logger.fatalError(ErrorCodes.kyc_status_duplicated, MSG_KYC_SESSION_DUPLICATE)
		if (userKyc.status === 'verified') {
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
	
		/**@dev if userKyc.status is 'requires_input' or 'processing' or 'bad_user_input' */
		/** Return ephemeral key */
		const ephemeralKey = await createEphemeralKey(userKyc.session_id, user.id, logger)
		logger.info(`Generate ephemeral key of user ${user.id}`)
		return new Response(
			JSON.stringify({
				verificationSessionId: userKyc.session_id,
				ephemeralKey: ephemeralKey.secret,
			}),
			{
				headers: { 'Content-Type': 'application/json' },
			},
		)
		
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
