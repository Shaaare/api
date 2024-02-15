import twilio from 'npm:twilio@4.22.0'
import { createUserClient } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'

const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID') || ''
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN') || ''
const TWILIO_VERIFY_SID = Deno.env.get('TWILIO_VERIFY_SID') || ''

const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)

Deno.serve(async (req) => {
	const logger = new Logger()

	logger.debug('Start `user-verification` EF')

	/** Check parameter */
	const { phoneNumber } = await req.json()
	if (!phoneNumber || phoneNumber === '') return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid phone number.')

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

	/** Check if user exist in public.user table */
	const userDbResponse = await supabase
		.from('user')
		.select()
		.eq('auth_id', authUser.id)
	if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, `Failed to get user ${authUser.id} data from public.user table`)
	if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)

	/** Send verification code */
	const verificationInstance  = await client.verify.v2
		.services(TWILIO_VERIFY_SID)
		.verifications
		.create({ to: phoneNumber, channel: 'sms' })
	if (!verificationInstance) return logger.fatalError(ErrorCodes.user_verification_failed, `Failed to send sms verification code to user ${authUser.id}.`)
	logger.debug({ userId: authUser.id, verificationInstance })
	
	/** Save pendding verification data in db */
	const updateResponse = await supabase
		.from('user')
		.update({ verification_response: JSON.stringify({ twilio: verificationInstance }) })
		.eq('auth_id', authUser.id)
		.select()
	if (!updateResponse) return logger.fatalError(ErrorCodes.db_update_failed, `Failed to save sms verification data for user ${authUser.id}.`)
	if (updateResponse.error) return logger.fatalError(ErrorCodes.db_update_failed, updateResponse.error)
	if (updateResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `Failed to save sms verification data for user ${authUser.id}.`)

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
