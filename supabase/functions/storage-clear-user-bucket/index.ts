import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { folderList } from '../utils/functions/storage-tools.ts'

Deno.serve((req) => {
	const logger = new Logger()
	logger.debug('Start `storage-clear-user-bucket` EF')

	const process = async () => {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		const bearer = req.headers.get('authorization') || ''
		if (!bearer) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Bearer token is required.')

		/** Read user folder */
		const folders = await folderList({ path: 'user', supabase: supabaseService })

		let deleted = 0
		if (folders && folders.length > 0) {
			for (const folder of folders) {
				let userId: bigint | null = null

				/** Extract user id from folder name */
				const stringUserId = folder.split('-').shift()
				try {
					if (stringUserId) userId = BigInt(stringUserId)
				} catch (e) {
					logger.warn(ErrorCodes.bad_request, `${stringUserId} is not a valid user id.`)
				}

				if (userId) {
					const path = `user/${folder}`
					logger.debug({ path })

					const { data, error } = await supabaseService
						.functions
						.invoke(
							'storage-clear-user-folder',
							{ body: { path } },
						)
					if (data && data.deleted) deleted += data.deleted
					else if (error) logger.error(ErrorCodes.storage_clear_user_folder_failed, error)
				}
			}
		}

		logger.success({ deleted })
		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	}

	process()
		.then(() => {})
		.catch((e) => logger.fatalError(ErrorCodes.internal_server_error, e))

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
