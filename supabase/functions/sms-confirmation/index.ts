// import { Twilio } from 'npm:twilio@4.22.0'
import axios from 'npm:axios@1.6.7'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TwilioVerificationCheckResponse, TwilioVerificationResponse } from '../utils/types/user-verification-response-types.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { User } from 'npm:@supabase/supabase-js@2.39.2'

const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID') || ''
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN') || ''
const TWILIO_SERVICE_SID = Deno.env.get('TWILIO_SERVICE_SID') || ''

interface ISmsConfirmationRequest {
	phoneNumber: string
	code: string
}

Deno.serve(async (req) => {
	const logger = new Logger()

	logger.debug('Start `sms-confirmation` EF')

	/** Translations */
	const i18n = i18nInitializer()
	const MSG_ALREADY_REGISTERED = i18n.t('sms-verification.already-registered')
	const MSG_AUTH_FAILED = i18n.t('user.auth-failed')
	const MSG_INVALID_CODE = i18n.t('sms-confirmation.invalid-code')
	const MSG_INVALID_PHONE_NUMBER = i18n.t('sms-verification.invalid-phone-number')
	const MSG_SMS_VERIFICATION_FAILED = i18n.t('sms-confirmation.verification-failed')
	const MSG_SESSION_NOT_INITIALIZED = i18n.t('sms-confirmation.session-not-initialized')
	const MSG_USER_NOT_FOUND = i18n.t('user.not-found')

	try {
	/** Check parameter(s) */
		const { phoneNumber, code } = await req.json() as ISmsConfirmationRequest
		if (!phoneNumber || phoneNumber === '') return logger.fatalError(ErrorCodes.parameter_invalid, MSG_INVALID_PHONE_NUMBER)
		if (!code || code === '') return logger.fatalError(ErrorCodes.parameter_invalid, MSG_INVALID_CODE)

		/** Authenticate user */
		const supabase = createUserClient(req)
		if (!supabase) return logger.fatalError(ErrorCodes.unauthorized, MSG_AUTH_FAILED)

		/** Auth user data */
		let authUser: User
		try {
			authUser = await getAuthUser(supabase, req, i18n)
		} catch (e) {
			return logger.fatalError(ErrorCodes.unauthorized, e)
		}
		logger.debug(`User uuid: ${authUser.id}`)

		/** Check verification session */
		const userDbResponse = await supabase
			.from('user')
			.select()
			.eq('auth_id', authUser.id)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
		if (userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		const { status, to } = userDbResponse.data[0].verification_response as TwilioVerificationResponse
		if (!status || !to) return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SESSION_NOT_INITIALIZED)
		if (to !== phoneNumber) return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SESSION_NOT_INITIALIZED)
		if (status === 'approved' && to === phoneNumber) return logger.fatalError(ErrorCodes.user_verification_failed, MSG_ALREADY_REGISTERED)

		const base64EncodedCredentials = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`)
		const verificationResponse = await axios.post<TwilioVerificationCheckResponse>(
			`https://verify.twilio.com/v2/Services/${TWILIO_SERVICE_SID}/VerificationCheck`, 
			new URLSearchParams({
				To: phoneNumber,
				Code: code
			}).toString(), // Axios prend en charge directement URLSearchParams, mais il faut convertir en chaîne pour `application/x-www-form-urlencoded`
			{
				headers: {
					'Content-Type': 'application/x-www-form-urlencoded',
					'Authorization': `Basic ${base64EncodedCredentials}`
				},
			}
		)
		if (!verificationResponse?.data || verificationResponse.status !== 200) return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SMS_VERIFICATION_FAILED)
		if (verificationResponse.data.status !== 'approved') return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SMS_VERIFICATION_FAILED)
		logger.debug({ user_id: authUser.id, verification_response: verificationResponse.data })

		/** Update user with new phone number */
		const updateResponse = await supabase
			.from('user')
			.update({
				mobile_phone: phoneNumber,
				verification_response: JSON.stringify({ twilio: verificationResponse.data })
			})
			.eq('auth_id', authUser.id)
			.select()
		if (!updateResponse) logger.error(ErrorCodes.db_update_failed, `Failed to save sms verification data for user ${authUser.id}.`)
		else if (updateResponse.error) logger.error(ErrorCodes.db_update_failed, updateResponse.error)
		else logger.success(`User ${authUser.id} sms verification confirmed.`)
	
		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})

