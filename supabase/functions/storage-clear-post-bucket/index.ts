import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { folderList } from '../utils/functions/storage-tools.ts'

Deno.serve((req) => {
	const logger = new Logger()
	logger.debug('Start `storage-clear-post-bucket` EF')

	const process = async () => {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		/** Read post folder */
		const folders = await folderList({ path: 'post', supabase: supabaseService })

		let deleted = 0
		if (folders && folders.length > 0) {
			for (const folder of folders) {
				let postId: bigint | null = null

				/** Extract post id from folder name */
				const stringPostId = folder.split('-').shift()
				try {
					if (stringPostId) postId = BigInt(stringPostId)
				} catch (e) {
					logger.warn(ErrorCodes.bad_request, `${stringPostId} is not a valid post id.`)
				}

				if (postId){
					const path = `post/${folder}`
					logger.info({ path })

					const { data, error } = await supabaseService
						.functions
						.invoke(
							'storage-clear-post-folder',
							{ body: { path } },
						)
					if (data && data.deleted) deleted += data.deleted
					else if (error) logger.error(ErrorCodes.storage_clear_post_folder_failed, error)
				}

			}
		}
		logger.success({ deleted })
	}

	process()
		.then(() => {})
		.catch((e) => logger.fatalError(ErrorCodes.internal_server_error, e))

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
