import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { fileList } from '../utils/functions/retrieve-media-path.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { DeletePayload } from '../utils/types/trigger-payload-types.ts'
import { UpdatePayload } from '../utils/types/trigger-payload-types.ts'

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
		if (!reqData.old_record) {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid records.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check schema */
		if (!reqData.schema || reqData.schema !== 'public') {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid schema.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Post folder */
		if (reqData.table === 'post') {
			const { table, old_record } = reqData as DeletePayload<PostRecord>
			const OLD_POST = old_record
			logger.debug({ OLD_POST })
		
			/** Delete post folder from global storage */
			const files = OLD_POST.media_url ? await fileList(OLD_POST.media_url, table, supabaseService) : undefined
			logger.debug({ files })
			if (!files || files.length === 0) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid media_url.')

			// deno-lint-ignore no-explicit-any
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const promises: Promise<any>[] = []
			for (const file of files) {
				const p = supabaseService.storage.from('global').remove([file])
				promises.push(p)
			}
			const results = await Promise.all(promises)
			logger.debug(results)
			// TODO: logs data and error
			logger.success(`Post ${OLD_POST.id}: folder deletion finished.`)
		}

		/** User folder */
		else if (reqData.table === 'user') {
			const { table, old_record } = reqData as UpdatePayload<UserRecord>
			const OLD_USER = old_record
			logger.debug({ OLD_USER })
		
			/** Delete user folder from global storage */
			const files = OLD_USER.profile_pic ? await fileList(OLD_USER.profile_pic, table, supabaseService) : undefined
			logger.debug({ files })
			if (!files || files.length === 0) return logger.fatalWarn(ErrorCodes.storage_file_not_found, `Profile picture file(s) not found for user ${OLD_USER.id}.`)

			const promises: Promise<any>[] = []
			for (const file of files) {
				const p = supabaseService.storage.from('global').remove([file])
				promises.push(p)
				// if(error) logger.error(ErrorCodes.storage_error, error)
				// if(data && data.length > 0) logger.info(`Media ${data[0]?.name} of ${data[0]?.owner} has been deleted.`)
			}
			const results = await Promise.all(promises)
			logger.debug(results)
			// TODO: logs data and error
			logger.success(`User ${OLD_USER.id}: folder deletion finished.`)
		}
		else return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid table.')
  
		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
