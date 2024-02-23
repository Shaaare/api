import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { retrieveMediaFolder } from '../utils/functions/retrieve-media-path.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { DeletePayload } from '../utils/types/trigger-payload-types.ts'
import { UpdatePayload } from '../utils/types/trigger-payload-types.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	
	logger.debug('Start `storage-folder-deletion` EF')

	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

	const data = await req.json()
	if (!data) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid request.')

	/** Check type */
	if (!data.type || data.type !== 'DELETE') {
		logger.warn(ErrorCodes.parameter_invalid, 'Invalid type.')
		return ErrorResponse(ErrorCodes.parameter_invalid)
	}

	/** Check records */
	if (!data.record || !data.old_record) {
		logger.warn(ErrorCodes.parameter_invalid, 'Invalid records.')
		return ErrorResponse(ErrorCodes.parameter_invalid)
	}

	/** Check schema */
	if (!data.schema || data.schema !== 'public') {
		logger.warn(ErrorCodes.parameter_invalid, 'Invalid schema.')
		return ErrorResponse(ErrorCodes.parameter_invalid)
	}

	/** Post folder */
	if (data.table === 'post') {
		const { table, old_record } = data as DeletePayload<PostRecord>
		const OLD_POST = old_record
		
		/** Delete post folder from global storage */
		const folder = retrieveMediaFolder(OLD_POST.media_url, table)
		if (!folder) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid media_url.')
		const deletedMedia = await supabaseService.storage.from('global').remove([folder])
		if(deletedMedia.error) logger.error(ErrorCodes.storage_error, deletedMedia.error)
		if(deletedMedia.data) logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)
	}

	/** User folder */
	else if (data.table === 'user') {
		const { table, old_record } = data as UpdatePayload<UserRecord>
		const OLD_USER = old_record
		
		/** Delete user folder from global storage */
		const folder = retrieveMediaFolder(OLD_USER.profile_pic, table)
		if (!folder) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid media_url.')
		const deletedMedia = await supabaseService.storage.from('global').remove([folder])
		if(deletedMedia.error) logger.error(ErrorCodes.storage_error, deletedMedia.error)
		if(deletedMedia.data) logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)
	}
	else return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid table.')
  
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
