import twilio from 'npm:twilio@4.22.0'
import { createUserClient } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TwilioVerificationResponse } from '../utils/types/user-verification-response-types.ts';

const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID') || ''
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN') || ''
const TWILIO_VERIFY_SID = Deno.env.get('TWILIO_VERIFY_SID') || ''

const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
Deno.serve(async (req) => {
	const logger = new Logger()

	logger.debug('Start `user-verification-confirmation` EF')

	/** Check parameter */
	const { phoneNumber, code } = await req.json()
	if (!phoneNumber || phoneNumber === '') return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid phone number.')
	if (!code || code === '') return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid code.')

	/** Authenticate user */
	const supabase = createUserClient(req)
	const jwt = req.headers.get('Authorization') || ''
	if (!supabase) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${jwt}`)

	/** Auth user data */
	const userResponse = await supabase.auth.getUser(jwt)
	if (!userResponse) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${jwt}`)
	if (userResponse.error) return logger.fatalError(ErrorCodes.unauthorized, userResponse.error)
	const authUser = userResponse.data.user
	if (!authUser) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${jwt}`)

	/** Check verification data in db */
	const userDbResponse = await supabase
		.from('user')
		.select()
		.eq('auth_id', authUser.id)
	if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, `Failed to get user ${authUser.id} data from public.user table`)
	if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
	if (userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_select_failed, `User ${authUser.id} not found.`)
	
	/** Check id already approved */
	const verification = userDbResponse.data[0].verification_response as TwilioVerificationResponse
	if (verification.twilio.status === 'approved') return logger.fatalError(ErrorCodes.user_verification_failed, `User ${authUser.id} already confirmed.`)
	
	/** Confirm with verification code */
	const verificationCheck  = await client
		.verify
		.v2
		.services(TWILIO_VERIFY_SID)
		.verificationChecks
		.create({
			to: phoneNumber,
			code: code,
		})
	if (!verificationCheck) return logger.fatalError(ErrorCodes.user_verification_failed, `Failed to confirm sms verification from user ${authUser.id}.`)
	if (verificationCheck.status !== 'approved') return logger.fatalError(ErrorCodes.user_verification_failed, `Confirm sms verification ${verificationCheck.status} from user ${authUser.id}.`)
	logger.debug({ userId: authUser.id, verificationCheck })

	/** Update user data in db */
	const updateResponse = await supabase
		.from('user')
		.update({
			mobile_phone: phoneNumber,
			verification_response: JSON.stringify({ twilio: verificationCheck })
		})
		.eq('auth_id', authUser.id)
		.select()
	if (!updateResponse) return logger.fatalError(ErrorCodes.db_update_failed, `Failed to save sms verification data for user ${authUser.id}.`)
	if (updateResponse.error) return logger.fatalError(ErrorCodes.db_update_failed, updateResponse.error)
	logger.success(`User ${authUser.id} sms verification confirmed.`)
	
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})

