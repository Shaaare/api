import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { User } from 'npm:@supabase/supabase-js@2.39.2'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { verifyFingerprint } from './fingerprint.ts'
import { createStripeSession } from './stripe.ts'


Deno.serve(async (req) => {
	const logger = new Logger()

	logger.debug('Start `verification-session` EF')

	/** Translations */
	const i18n = i18nInitializer()
	const MSG_AUTH_FAILED = i18n.t('user.auth-failed')
	const MSG_USER_NOT_FOUND = i18n.t('user.not-found')
	const MSG_KYC_NOT_FOUND = i18n.t('kyc.not-found')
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
		logger.debug(`User uuid: ${authUser.id}`)

		/** User data */
		const userDbResponse = await supabase.from('user').select().eq('auth_id', authUser.id)
		logger.debug(`UserDbResponse: ${JSON.stringify(userDbResponse)}`)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0)
			return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		const user = userDbResponse.data[0]

		/** KYC data */
		const kycDbResponse = await supabase.from('kyc').select().eq('user_id', user.id)
		console.log({kycDbResponse})
		if (!kycDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_KYC_NOT_FOUND)
		if (kycDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycDbResponse.error)
		if (!kycDbResponse.data || kycDbResponse.data.length === 0){
			await verifyFingerprint(logger, user)
		}
		
		const userKyc = kycDbResponse.data[0]
		// Else check if verification session is already created
		logger.debug(`User ${user.id} KYC: ${JSON.stringify(userKyc)}`)
	
		/** If status Redacted it throw */
		if (userKyc.status === 'redacted'){
			logger.fatalError(ErrorCodes.kyc_status_redeacted, 'User session is redacted.')
			// 	throw new ForbiddenRequestError('user session is redacted')
		}
		let verificationSessionId: string
		let isVerifiedSession = false
		/** Check if user have a verificationSessionId */
		if (userKyc.session_id) {
			logger.info(`user ${user.id} have a verification session id: ${userKyc.session_id}`)
			if (userKyc.status === 'duplicate') {
				logger.fatalError(ErrorCodes.kyc_status_duplicated, 'User marked as duplicate.')
				// throw new ForbiddenRequestError('user marked as duplicate')
			}
			verificationSessionId = userKyc.session_id,
			isVerifiedSession = userKyc.status === 'verified'

		}
		// get the user wallet
		const userWalletResponse = await supabase.from('wallet').select().eq('user_id', user.id)
		if (!userWalletResponse) return logger.fatalError(ErrorCodes.db_select_failed, 'Wallet not found')
		if (userWalletResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userWalletResponse.error)
		if (!userWalletResponse.data || userWalletResponse.data.length === 0)
			return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		const wallet = userWalletResponse.data[0]
		/** Else create a verificationSession */
		const result = await createStripeSession(user.id, wallet.address)
		verificationSessionId = result.id
		/** Update the user verificationSessionId */
		const updateResponse = await supabase.from('kyc').update({ session_id: verificationSessionId, status: 'requires_input', retries: 0 }).eq('user_id', user.id)
		if (!updateResponse) logger.error(ErrorCodes.db_update_failed, `Failed to save verification session id for user ${user.id}.`)
		else if (updateResponse.error) logger.error(ErrorCodes.db_update_failed, updateResponse.error)
		else logger.success(`User ${user.id} verification session id have been created.`)
	
		return new Response(JSON.stringify({
			isVerifiedSession,
			verificationSessionId,
		}), {
			headers: { 'Content-Type': 'application/json' },
		})
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
