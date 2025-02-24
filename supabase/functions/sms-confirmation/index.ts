import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { User } from 'npm:@supabase/supabase-js@2.48.1'
import axios from 'npm:axios@1.6.8'
import { createUserClient, getAuthUser, supabaseService } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TwilioVerificationCheckResponse, TwilioVerificationResponse } from '../utils/types/user-verification-response-types.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { Json } from '../utils/database/types/database.types.ts'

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

	try {
		/** Translations */
		const i18n = i18nInitializer()
		const MSG_ALREADY_REGISTERED = i18n.t('sms-verification.already-registered')
		const MSG_AUTH_FAILED = i18n.t('user.auth-failed')
		const MSG_INVALID_CODE = i18n.t('sms-confirmation.invalid-code')
		const MSG_INVALID_PHONE_NUMBER = i18n.t('sms-verification.invalid-phone-number')
		const MSG_SMS_VERIFICATION_FAILED = i18n.t('sms-confirmation.verification-failed')
		const MSG_SESSION_NOT_INITIALIZED = i18n.t('sms-confirmation.session-not-initialized')
		const MSG_USER_NOT_FOUND = i18n.t('user.not-found')

		/** Check parameter(s) */
		const { phoneNumber, code } = await req.json() as ISmsConfirmationRequest
		if (!phoneNumber || phoneNumber === '') return logger.fatalError(ErrorCodes.parameter_invalid, MSG_INVALID_PHONE_NUMBER)
		if (!code || code === '') return logger.fatalError(ErrorCodes.parameter_invalid, MSG_INVALID_CODE)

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
		const userDbResponse = await supabase
			.from('user')
			.select()
			.eq('auth_id', authUser.id)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		const user = userDbResponse.data[0]

		/** Check verification session */
		const sms_verification = user.sms_verification ? JSON.parse(user.sms_verification as string) as TwilioVerificationResponse : null
		logger.debug(sms_verification)
		if (sms_verification) {
			const { status, to } = sms_verification as TwilioVerificationResponse
			if (!status || !to) return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SESSION_NOT_INITIALIZED)
			if (to !== phoneNumber) return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SESSION_NOT_INITIALIZED)
			if (status === 'approved' && to === phoneNumber) return logger.fatalError(ErrorCodes.user_verification_failed, MSG_ALREADY_REGISTERED)
		} else return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SESSION_NOT_INITIALIZED)

		/** Check code */
		const base64EncodedCredentials = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`)
		const verificationResponse = await axios.post<TwilioVerificationCheckResponse>(
			`https://verify.twilio.com/v2/Services/${TWILIO_SERVICE_SID}/VerificationCheck`,
			new URLSearchParams({
				To: phoneNumber,
				Code: code,
			}).toString(),
			{
				headers: {
					'Content-Type': 'application/x-www-form-urlencoded',
					'Authorization': `Basic ${base64EncodedCredentials}`,
				},
			},
		)
		if (!verificationResponse || !verificationResponse.data || verificationResponse.status !== 200) return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SMS_VERIFICATION_FAILED)
		if (verificationResponse.data.status !== 'approved') return logger.fatalError(ErrorCodes.user_verification_failed, MSG_SMS_VERIFICATION_FAILED)
		logger.debug({ user_id: authUser.id, verification_response: verificationResponse.data })

		/** Update user with new phone number */
		const updateResponse = await supabaseService
			.from('user')
			.update({
				mobile_phone: phoneNumber,
				sms_verification: verificationResponse.data as Json,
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

