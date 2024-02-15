import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { processPostNotation } from './process-post-notation.ts'
import { processProfilePicNotation } from './process-profile-pic-notation.ts'

Logger.info('Start `notation` EF')

export interface INotationRequest {
	type: 'UPDATE'
	table: 'post' | 'user'
	record: PostRecord | UserRecord
	old_record: null | PostRecord | UserRecord
	schema: 'public'
}

const verifyTable = (table: string): boolean => {
	return table === 'post' || table === 'user'
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return Logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')
	
	const { type, table, record, old_record, schema } = await req.json() as INotationRequest
	
	/** Check type */
	if (!type) return Logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing type.')
	if (type !== 'UPDATE') return Logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid type.')

	/** Check is valid table */
	if (!table) return Logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing table.')
	if (!verifyTable(table)) return Logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid table.')

	/** Check records */
	if (!record) return Logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing record.')
	if (!old_record) return Logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing old_record.')

	/** Check schema */
	if (!schema) return Logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing schema.')
	if (schema !== 'public') return Logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid schema.')

	/** Post processing */
	if (table === 'post') {
		const OLD = old_record as PostRecord
		processPostNotation({ type, table, record, old_record, schema })
			.then(() => {
				Logger.debug(`Post ${OLD.id} notation process finished.`)
			})
			.catch((e) => {
				Logger.error(ErrorCodes.internal_server_error, `Post ${OLD.id} from user ${OLD.user_id} notation process failed.`)
				Logger.error(ErrorCodes.internal_server_error, e)
			})
	}

	/** User processing */
	if (table === 'user') {
		const OLD = old_record as UserRecord
		processProfilePicNotation({ type, table, record, old_record, schema })
			.then(() => {
				Logger.debug(`User ${OLD.id} profile picture notation process finished.`)
			})
			.catch((e) => {
				Logger.error(ErrorCodes.internal_server_error, `User ${OLD.id} profile picture notation process failed.`)
				Logger.error(ErrorCodes.internal_server_error, e)
			})
	}

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
