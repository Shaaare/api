import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { processPostNotationDynamicPrompt } from './process-post-notation-dynamic-prompt.ts'
import { processPostNotation } from './process-post-notation.ts'
import { processProfilePicNotation } from './process-profile-pic-notation.ts'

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
	const logger = new Logger()
	logger.debug('Start `notation` EF')

	try {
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
			const NEW = record as PostRecord
			const OLD = old_record as PostRecord

			/** Post dynamic prompt notation */
			if (NEW.prompt_id) {
				try {
					await processPostNotationDynamicPrompt({ type, table, record, old_record, schema, logger })
				} catch (e) {
					logger.error(ErrorCodes.notation_failed, e)
					logger.error(ErrorCodes.notation_failed, `Notation of Post-${OLD.id} prompt: failed.`)
				}
			}

			/** Post notation */
			else {
				try {
					await processPostNotation({ type, table, record, old_record, schema, logger })
				} catch (e) {
					logger.error(ErrorCodes.notation_failed, e)
					logger.error(ErrorCodes.notation_failed, `Notation of Post-${OLD.id} from User-${OLD.user_id}: failed.`)
				}
			}
		}

		/** User processing */
		if (table === 'user') {
			const OLD = old_record as UserRecord
			try {
				await processProfilePicNotation({ type, table, record, old_record, schema }, logger)
			} catch (e) {
				logger.error(ErrorCodes.notation_failed, e)
				logger.error(ErrorCodes.notation_failed, `Notation of User-${OLD.id} profile picture: failed.`)
			}
		}

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
