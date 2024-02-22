import axios from 'npm:axios@1.6.7'
import { User } from 'npm:@supabase/supabase-js@2.39.2'
import { createUserClient, getAuthUser, supabaseService } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TwilioVerificationResponse } from '../utils/types/user-verification-response-types.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'

const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID') || ''
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN') || ''
const TWILIO_SERVICE_SID = Deno.env.get('TWILIO_SERVICE_SID') || ''
const SMS_VERIFICATION_ATTEMPTS_LIMIT = parseInt(Deno.env.get('SMS_VERIFICATION_ATTEMPTS_LIMIT') || '3')
const SMS_VERIFICATION_ATTEMPTS_RESET_TIME = parseInt(Deno.env.get('SMS_VERIFICATION_ATTEMPTS_RESET_TIME') || '60')

interface ISmsVerificationRequest {
	phoneNumber: string
}

const checkVerificationNumber = (user: UserRecord, phoneNumber: string): boolean => {
	let isGood = true
	if (user) {
		const { sms_verification } = user
		const verification = sms_verification ? JSON.parse(sms_verification as string) as TwilioVerificationResponse : null
		if (verification) {
			const { date_created, date_updated, send_code_attempts } = verification
			const date = date_updated ? new Date(date_updated) : new Date(date_created)
			const timeLimit = SMS_VERIFICATION_ATTEMPTS_RESET_TIME * 1000
			if (
				send_code_attempts &&
				send_code_attempts.length >= SMS_VERIFICATION_ATTEMPTS_LIMIT &&
				verification.to === phoneNumber &&
				verification.status === 'pending' &&
				Date.now() - date.getTime() < timeLimit
			) {
				isGood = false
			}
		}
	}
	return isGood
}

Deno.serve(async (req) => {
	const logger = new Logger()

	logger.debug('Start `sms-verification` EF')

	/** Translations */
	const i18n = i18nInitializer()
	const MSG_AUTH_FAILED = i18n.t('user.auth-failed')
	const MSG_FAILED_TO_SEND_SMS = i18n.t('sms-verification.failed-to-send-sms')
	const MSG_INVALID_PHONE_NUMBER = i18n.t('sms-verification.invalid-phone-number')
	const MSG_USER_NOT_FOUND = i18n.t('user.not-found')

	/** Check parameter(s) */
	const { phoneNumber } = await req.json() as ISmsVerificationRequest
	if (!phoneNumber || phoneNumber === '') return logger.fatalError(ErrorCodes.parameter_invalid, MSG_INVALID_PHONE_NUMBER)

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
		const userDbResponse = await supabase
			.from('user')
			.select()
			.eq('auth_id', authUser.id)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
		const user = userDbResponse.data[0]
		const { mobile_phone, sms_verification } = user
		logger.debug({ same_mobile_phone: mobile_phone === phoneNumber })
		logger.debug({ sms_verification })

		/** Check phoneNumber */
		const MSG_ALREADY_REGISTERED = i18n.t('sms-verification.already-registered', { phoneNumber })
		if (user.mobile_phone === phoneNumber) return logger.fatalError(ErrorCodes.parameter_invalid, MSG_ALREADY_REGISTERED)
		const phoneAlreadyRegisteredResponse = await supabaseService
			.from('user')
			.select('*')
			.eq('mobile_phone', phoneNumber)
		if (phoneAlreadyRegisteredResponse && phoneAlreadyRegisteredResponse.data && phoneAlreadyRegisteredResponse.data.length > 0) return logger.fatalError(ErrorCodes.parameter_invalid, MSG_ALREADY_REGISTERED)
		
		/** Check number of aptempts */
		const MSG_NB_ATTEMPTS_EXCEEDED = i18n.t('sms-verification.number-of-attempts-exceeded', { id: authUser.id })
		if (!checkVerificationNumber(user, phoneNumber)) return logger.fatalError(ErrorCodes.sms_limit_exceeded, MSG_NB_ATTEMPTS_EXCEEDED)

		try {
			/** Send message to user */
			const base64EncodedCredentials = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`)
			const sendResponse = await axios.post<TwilioVerificationResponse>(
				`https://verify.twilio.com/v2/Services/${TWILIO_SERVICE_SID}/Verifications`, 
				new URLSearchParams({
					To: phoneNumber,
					Channel: 'sms'
				}).toString(),
				{
					headers: {
						'Content-Type': 'application/x-www-form-urlencoded',
						'Authorization': `Basic ${base64EncodedCredentials}`
					},
				}
			)
			logger.debug({ userId: authUser.id, sendResponse })
			if (!sendResponse || sendResponse.status !== 201) return logger.fatalError(ErrorCodes.sms_failed, MSG_FAILED_TO_SEND_SMS)
			logger.success(`SMS sent to user ${authUser.id}`)

			/** Save pendding verification data in db */
			const updateResponse = await supabaseService
				.from('user')
				.update({ sms_verification: JSON.stringify(sendResponse.data) })
				.eq('auth_id', authUser.id)
				.select()
			if (!updateResponse) logger.error(ErrorCodes.db_update_failed, `Failed to save sms verification data for user ${authUser.id}.`)
			else if (updateResponse.error) logger.error(ErrorCodes.db_update_failed, updateResponse.error)
			else if (!updateResponse.data || updateResponse.data.length === 0) logger.error(ErrorCodes.db_update_failed, `Failed to save sms verification data for user ${authUser.id}.`)
			else logger.success(`SMS verification session ${sendResponse.data.sid} saved in database.`)

		} catch (e) {
			return logger.fatalError(ErrorCodes.sms_failed, e)
		}

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
