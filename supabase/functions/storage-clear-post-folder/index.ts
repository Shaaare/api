import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { getUnusedPostFiles } from '../utils/functions/storage-tools.ts'
import { deleteFiles } from '../utils/functions/storage-tools.ts'
import { fileList } from '../utils/functions/storage-tools.ts'
import { PostRecord } from '../utils/types/common-types.ts'

type StorageClearPostFolderRequest = {
  path: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `storage-clear-post-folder` EF')

	let deleted = 0
	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		/** Request param */
		const reqData = await req.json()
		if (!reqData) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid request.')

		/** Path from request param  */
		const { path } = reqData as StorageClearPostFolderRequest
		if (!path) return logger.fatalError(ErrorCodes.parameter_invalid, `'path' is required.`)
		if (path.startsWith('post/') === false) return logger.fatalError(ErrorCodes.parameter_invalid, `Invalid path: ${path}`)
		logger.debug({ path })

		/** Post folders */
		const folder = path.split('/').pop()

		/** Extract post id from folder name */
		let postId: bigint | null = null
		const stringPostId = folder ? folder.split('-').shift() : undefined
		try {
			if (stringPostId) postId = BigInt(stringPostId)
		} catch (e) {
			logger.warn(ErrorCodes.bad_request, `${stringPostId} is not a valid post id.`)
		}

		logger.debug({ postId })
		if (postId) {
			let post: PostRecord | null = null
			const response = await supabaseService
				.from('post')
				.select('*')
				.eq('id', postId)
			if (response && response.data && response.data.length > 0) post = response.data[0]
			logger.debug({ postId: post?.id })

			/** When database error */
			if (response.error) logger.error(ErrorCodes.internal_server_error, response.error)

			/** Delete folder not used */
			else if (!post) {
				logger.debug(`Delete folder ${path}...`)
				const files = await fileList({ path, supabase: supabaseService })
				logger.debug({ files })
				if (files.length > 0) {
					const nb = await deleteFiles({ supabase: supabaseService, logger, files })
					deleted += nb
				}
			}

			/** Clear used folder / delete unused files */
			else {
				logger.debug(`Clear folder ${path}...`)
				const files = await getUnusedPostFiles({ supabase: supabaseService, logger, path })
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
