import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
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
	if (!isServiceRole) return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
	
	const { type, table, record, old_record, schema } = await req.json() as INotationRequest
	
	/** Check type */
	if (!type) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing type.', 400)
	if (type !== 'UPDATE') return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid type.', 400)

	/** Check is valid table */
	if (!table) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing table.', 400)
	if (!verifyTable(table)) return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid table.', 400)

	/** Check records */
	if (!record) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing record.', 400)
	if (!old_record) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing old_record.', 400)

	/** Check schema */
	if (!schema) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing schema.', 400)
	if (schema !== 'public') return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid schema.', 400)

	/** Post processing */
	if (table === 'post') {
		const OLD = old_record as PostRecord
		processPostNotation({ type, table, record, old_record, schema })
			.then(() => {
				console.info(`Post ${OLD.id} notation process finished.`)
			})
			.catch((e) => {
				console.error(`Post ${OLD.id} from user ${OLD.user_id} notation process failed.`)
				console.error(e)
			})
	}

	/** User processing */
	if (table === 'user') {
		const OLD = old_record as UserRecord
		processProfilePicNotation({ type, table, record, old_record, schema })
			.then(() => {
				console.info(`User ${OLD.id} profile picture notation process finished.`)
			})
			.catch((e) => {
				console.error(`User ${OLD.id} profile picture notation process failed.`)
				console.error(e)
			})
	}

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
