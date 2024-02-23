import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { UpdatePayload } from '../utils/types/trigger-payload-types.ts'

console.log('Hello from Functions!')

Deno.serve(async (req) => {
	const logger = new Logger()
	
	logger.debug('Start `account-deletion` EF')

	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

	const { type, table, record, old_record, schema } = await req.json() as UpdatePayload<UserRecord>

	/** Check type */
	if (!type) {
		logger.warn(ErrorCodes.parameter_invalid, 'Missing type.')
		return logger.fatalError(ErrorCodes.parameter_invalid)
	}

	/** Check is valid table */
	if (!table || table !== 'user') {
		logger.warn(ErrorCodes.parameter_invalid, 'Invalid table.')
		return logger.fatalError(ErrorCodes.parameter_invalid)
	}

	/** Check records */
	if (!record || !old_record) {
		logger.warn(ErrorCodes.parameter_invalid, 'Invalid records.')
		return logger.fatalError(ErrorCodes.parameter_invalid)
	}

	/** Check schema */
	if (!schema || schema !== 'public') {
		logger.warn(ErrorCodes.parameter_invalid, 'Invalid schema.')
		return logger.fatalError(ErrorCodes.parameter_invalid)
	}

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})

