import { nanoid } from 'npm:nanoid@5.0.5'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { processPostNotation } from './process-post-notation.ts'
import { processProfilePicNotation } from './process-profile-pic-notation.ts'

const start = Date.now()
const id = nanoid(6)
const logger = new Logger({ id })

logger.debug('Start `notation` EF')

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
	if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')
	
	const { type, table, record, old_record, schema } = await req.json() as INotationRequest
	
	/** Check type */
	if (!type) return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing type.')
	if (type !== 'UPDATE') return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid type.')

	/** Check is valid table */
	if (!table) return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing table.')
	if (!verifyTable(table)) return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid table.')

	/** Check records */
	if (!record) return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing record.')
	if (!old_record) return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing old_record.')

	/** Check schema */
	if (!schema) return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing schema.')
	if (schema !== 'public') return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid schema.')

	/** Post processing */
	if (table === 'post') {
		const OLD = old_record as PostRecord
		processPostNotation({ type, table, record, old_record, schema, logger })
			.then(() => {
				logger.debug(`Post ${OLD.id} notation process finished. (time: ${Date.now() - start}ms)`)
			})
			.catch((e) => {
				logger.error(ErrorCodes.internal_server_error, `Post ${OLD.id} from user ${OLD.user_id} notation process failed. Time: ${Date.now() - start}ms.`)
				logger.error(ErrorCodes.internal_server_error, e)
			})
	}

	/** User processing */
	if (table === 'user') {
		const OLD = old_record as UserRecord
		processProfilePicNotation({ type, table, record, old_record, schema }, logger)
			.then(() => {
				logger.debug(`User ${OLD.id} profile picture notation process finished. (time: ${Date.now() - start}ms)`)
			})
			.catch((e) => {
				logger.error(ErrorCodes.internal_server_error, `User ${OLD.id} profile picture notation process failed. Time: ${Date.now() - start}ms.`)
				logger.error(ErrorCodes.internal_server_error, e)
			})
	}

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
