import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { Logger } from '../utils/error/logger.ts'
import { isFolder, fileList, deleteFiles, getUnusedPostFiles } from '../utils/functions/storage-tools.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { PostRecord } from '../utils/types/common-types.ts'

type ClearPostBucketParams = {
  supabase: SupabaseClient
  logger: Logger
}

export const processClearPostBucket = async ({ supabase, logger }: ClearPostBucketParams) => {
	/** Read post folder */
	const folders = await supabase.storage.from('global').list('post')
	if (folders.error) return logger.fatalError(ErrorCodes.storage_error, folders.error)

	if (folders && folders.data && folders.data.length > 0) {
		for (const folder of folders.data) {
			if (isFolder(folder)) {
				const postId = folder.name.split('-').shift()
				if (postId) {
					let post: PostRecord | null = null
					const response = await supabase
						.from('post')
						.select('*')
						.eq('id', parseInt(postId))
					if (response && response.data && response.data.length > 0) post = response.data[0]

					/** When database error */
					if (response.error) logger.error(ErrorCodes.internal_server_error, response.error)

					/** Delete folder not used */
					else if (!post) {
						const files = await fileList({ path: `post/${folder.name}`, supabase })
						if (files.length > 0) await deleteFiles({ supabase, logger, files })
					}

					/** Clear used folder / delete unused files */
					else {
						const files = await getUnusedPostFiles ({ supabase, logger, folder: `post/${folder.name}` })
						if (files.length > 0) await deleteFiles({ supabase, logger, files })
					}
				}
			}
		}
	}
}