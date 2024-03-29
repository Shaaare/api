import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { fileList } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { DeletePayload } from '../utils/types/trigger-payload-types.ts'

const isProcessable = (data: DeletePayload<PostRecord>) => {
	let isProcessing = true
	const { type, table, record, old_record } = data
	const OLD_POST = old_record

	if (table !== 'post') isProcessing = false
	else if (type !== 'DELETE') isProcessing = false
	else if (record) isProcessing = false
	else if (!OLD_POST.media_url) isProcessing = false

	return isProcessing
}

export const postFolderDeletion = async (post: PostRecord, logger: Logger) => {
	/** Delete post folder from global storage */
	const files = post.media_url ? await fileList(post.media_url, 'post', supabaseService) : undefined
	if (!files || files.length === 0) return logger.fatalError(ErrorCodes.parameter_invalid, 'Invalid media_url.')
	logger.debug(files)

	// deno-lint-ignore no-explicit-any
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const promises: Promise<any>[] = []
	for (const file of files) {
		const p = supabaseService.storage.from('global').remove([file])
		promises.push(p)
	}
	const results = await Promise.allSettled(promises)
	if (results) results.forEach((result) => {
		if (result) logger.debug(result)
	})

	logger.info(`Post ${post.id}: folder deletion finished.`)
}

export const postFolderDeletionProcessing = async (data: DeletePayload<PostRecord>, logger: Logger) => {
	if (!isProcessable(data)) return logger.fatalWarn(ErrorCodes.bad_request, 'Cannot start post folder deletion.')
	const { table, old_record } = data
	const OLD_POST = old_record
	logger.debug({
		post_id: OLD_POST.id,
		media_url: OLD_POST.media_url,
	})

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
	const results = await Promise.allSettled(promises)
	if (results) results.forEach((result) => {
		if (result) logger.debug(result)
	})

	logger.success(`Post ${OLD_POST.id}: folder deletion finished.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}