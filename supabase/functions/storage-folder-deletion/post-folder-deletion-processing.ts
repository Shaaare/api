import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { fileList } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { DeletePayload } from '../utils/types/trigger-payload-types.ts'

export const postFolderDeletionProcessing = async (data: DeletePayload<PostRecord>, logger: Logger) => {
	const { table, old_record } = data
	const OLD_POST = old_record
	logger.debug({ OLD_POST })

	/** Delete post folder from global storage */
	const files = OLD_POST.media_url ? await fileList(OLD_POST.media_url, table, supabaseService) : undefined
	if (!files || files.length === 0) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid media_url.')
	logger.debug(files)

	// deno-lint-ignore no-explicit-any
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const promises: Promise<any>[] = []
	for (const file of files) {
		const p = supabaseService.storage.from('global').remove([file])
		promises.push(p)
	}
	const results = await Promise.all(promises)
	if (results) results.forEach(({ error, data }) => {
		if (error) logger.warn(ErrorCodes.storage_error, error)
		if (data) logger.debug(data)
	})
	logger.success(`Post ${OLD_POST.id}: folder deletion finished.`)
}