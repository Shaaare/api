import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { Logger } from '../utils/error/logger.ts'
import { isFolder, fileList, deleteFiles } from '../utils/functions/storage-tools.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { getUnusedUserFiles } from '../utils/functions/storage-tools.ts'

type ClearUserBucketParams = {
  supabase: SupabaseClient
  logger: Logger
}

export const processClearUserBucket = async ({ supabase, logger }: ClearUserBucketParams) => {
	/** Read user folder */
	const folders = await supabase.storage.from('global').list('user')
	if (folders.error) return logger.fatalError(ErrorCodes.storage_error, folders.error)

	if (folders && folders.data && folders.data.length > 0) {
		for (const folder of folders.data) {
			if (isFolder(folder)) {
				const userId = folder.name.split('-').shift()
				if (userId) {
					let user: UserRecord | null = null
					const response = await supabase
						.from('user')
						.select('*')
						.eq('id', parseInt(userId))
					if (response && response.data && response.data.length > 0) user = response.data[0]

					/** When database error */
					if (response.error) logger.error(ErrorCodes.internal_server_error, response.error)

					/** Delete folder not used */
					else if (!user) {
						const files = await fileList({ path: `user/${folder.name}`, supabase })
						if (files.length > 0) await deleteFiles({ supabase, logger, files })
					}

					/** Clear used folder / delete unused files */
					else {
						const files = await getUnusedUserFiles ({ supabase, logger, folder: `user/${folder.name}` })
						if (files.length > 0) await deleteFiles({ supabase, logger, files })
					}
				}
			}
		}
	}
}
