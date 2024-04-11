import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { DeletionReason, UserRecord } from '../utils/types/common-types.ts'
import { UpdatePayload } from '../utils/types/trigger-payload-types.ts'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const USER_DELETION_EMAIL_FROM = Deno.env.get('USER_DELETION_EMAIL_FROM')
const USER_DELETION_EMAIL_SUBJECT = Deno.env.get('USER_DELETION_EMAIL_SUBJECT')
const USER_DELETION_EMAIL_HTML = Deno.env.get('USER_DELETION_EMAIL_HTML')

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `account-deletion-email` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		const { type, table, record, old_record, schema } = await req.json() as UpdatePayload<UserRecord>

		/** Check type */
		if (!type) {
			logger.warn(ErrorCodes.parameter_invalid, 'Missing type.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check is valid table */
		if (!table || table !== 'user') {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid table.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check records */
		if (!record || !old_record) {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid records.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check schema */
		if (!schema || schema !== 'public') {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid schema.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		const NEW_USER = record
		const OLD_USER = old_record
		if (!NEW_USER.deletion_time) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Invalid 'deletion_time' for user ${OLD_USER.id}.`)
		if (NEW_USER.deletion_time === OLD_USER.deletion_time) return logger.fatalWarn(ErrorCodes.user_email_already_sent, `Email already sent for user ${OLD_USER.id}.`)
		if (!NEW_USER.deletion_reason || !NEW_USER.deletion_reason.includes(DeletionReason.user_inactive)) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Email send only if 'deletion_reason' id ${DeletionReason.user_inactive}.`) //TODO: Improve the logger message
		if (!OLD_USER.email) return logger.fatalError(ErrorCodes.user_email_not_found, `Email not found from user ${OLD_USER.id}.`)


		const res = await fetch('https://api.resend.com/emails', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${RESEND_API_KEY}`,
			},
			body: JSON.stringify({
				from: USER_DELETION_EMAIL_FROM,
				to: OLD_USER.email,
				subject: USER_DELETION_EMAIL_SUBJECT,
				html: USER_DELETION_EMAIL_HTML,
			}),
		})

		const data = await res.json()
		logger.debug(data)
		logger.success(`Email sent to user ${OLD_USER.id}`)

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch {
		return logger.fatalError(ErrorCodes.user_email_sent_failed, `Failed to send email from user ${OLD_USER.id}.`)
	}
})

