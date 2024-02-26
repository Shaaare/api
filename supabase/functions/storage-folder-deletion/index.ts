import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { DeletePayload } from '../utils/types/trigger-payload-types.ts'
import { UpdatePayload } from '../utils/types/trigger-payload-types.ts'
import { postFolderDeletionProcessing } from './post-folder-deletion-processing.ts'
import { userFolderDeletionProcessing } from './user-folder-deletion-processing.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	
	logger.debug('Start `storage-folder-deletion` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		const reqData = await req.json()
		if (!reqData) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid request.')
		logger.debug(reqData)

		/** Check type */
		if (!reqData.type || reqData.type !== 'DELETE') {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid type.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check records */
		if (reqData.record) {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid records.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}
		if (!reqData.old_record) {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid records.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check schema */
		if (!reqData.schema || reqData.schema !== 'public') {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid schema.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Delete post folder */
		if (reqData.table === 'post') {
			await postFolderDeletionProcessing(reqData as DeletePayload<PostRecord>, logger)
		}

		/** Delete user folder */
		else if (reqData.table === 'user') {
			await userFolderDeletionProcessing(reqData as UpdatePayload<UserRecord>, logger)
		}

		/** Unsupported case */
		else return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid table.')
  
		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
