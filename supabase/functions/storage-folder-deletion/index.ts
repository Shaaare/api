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

		/** Check schema */
		if (!reqData.schema || reqData.schema !== 'public') {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid schema.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Processing on table type */
		switch (reqData.table) {
			case 'post':
				/** Delete post folder */
				return await postFolderDeletionProcessing(reqData as DeletePayload<PostRecord>, logger)
			case 'user':
				/** Delete user folder */
				return await userFolderDeletionProcessing(reqData as UpdatePayload<UserRecord>, logger)
			default:
				/** Unsupported case */
				return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid table.')
		}
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
