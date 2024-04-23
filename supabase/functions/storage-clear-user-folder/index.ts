import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { fileList } from '../utils/functions/storage-tools.ts'
import { deleteFiles } from '../utils/functions/storage-tools.ts'
import { getUnusedUserFiles } from '../utils/functions/storage-tools.ts'
import { UserRecord } from '../utils/types/common-types.ts'

type StorageClearUserFolderRequest = {
  path: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `storage-clear-user-folder` EF')

	try {
		let deleted = 0

		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		/** Request param */
		const reqData = await req.json()
		if (!reqData) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid request.')

		/** Path from request param  */
		const { path } = reqData as StorageClearUserFolderRequest
		if (!path) return logger.fatalError(ErrorCodes.parameter_invalid, `'path' is required.`)
		if (path.startsWith('user/') === false) return logger.fatalError(ErrorCodes.parameter_invalid, `Invalid path: ${path}`)
		logger.debug({ path })

		/** User folder */
		const folder = path.split('/').pop()

		/** Extract user id from folder name */
		let userId: bigint | null = null
		const stringUserId = folder ? folder.split('-').shift() : undefined
		try {
			if (stringUserId) userId = BigInt(stringUserId)
		} catch (e) {
			logger.warn(ErrorCodes.bad_request, `${stringUserId} is not a valid user id.`)
		}

		if (userId) {
			let user: UserRecord | null = null
			const response = await supabaseService
				.from('user')
				.select('*')
				.eq('id', userId)
			if (response && response.data && response.data.length > 0) user = response.data[0]
			logger.debug({ userId: user?.id })

			/** When database error */
			if (response && response.error) logger.error(ErrorCodes.internal_server_error, response.error)

			/** Delete folder not used */
			else if (!user) {
				logger.debug(`Delete folder ${path}...`)
				const files = await fileList({ path, supabase: supabaseService })
				if (files.length > 0) {
					const nb = await deleteFiles({ supabase: supabaseService, logger, files })
					deleted += nb
				}
			}

			/** Clear used folder / delete unused files */
			else {
				logger.debug(`Clear folder ${path}...`)
				const files = await getUnusedUserFiles ({ supabase: supabaseService, logger, path })
				if (files.length > 0) {
					const nb = await deleteFiles({ supabase: supabaseService, logger, files })
					deleted += nb
				}
			}
		}

		return new Response(
			JSON.stringify({ deleted }),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
