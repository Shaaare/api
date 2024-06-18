import { supabaseService } from '../utils/database/supabase-client.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { deleteImage } from '../utils/functions/delete-image.ts'
import { deletePostVectors } from '../utils/functions/delete-vectors.ts'
import { CheckIsDuplicateResponse } from './check-duplicate.ts'

export const postHandler = async (currentPost: PostRecord, check: CheckIsDuplicateResponse, logger: Logger) => {

	if (!check.isUnique) {
		/** Delete image */
		if (currentPost.media_url) {
			/** Delete vectors */
			try {
				const isDeleted = await deletePostVectors({
					postId: currentPost.id,
					path: currentPost.media_url,
					supabase: supabaseService,
					logger,
				})
				if (!isDeleted) logger.warn(ErrorCodes.media_vector_not_found, `No vector of post ${currentPost.id} could be deleted.`)
			} catch (e) {
				logger.error(ErrorCodes.media_vector_delete_failed, e)
			}

			/** Delete file */
			try {
				await deleteImage({
					url: currentPost.media_url,
					type: 'post',
					supabase: supabaseService,
					logger,
				})
			} catch (e) {
				logger.error(ErrorCodes.storage_error, e)
			}
		}

		const updatedPost = await supabaseService
			.from('post')
			.update({
				moderation: 'duplicate',
				media_url: null,
				score: null,
				has_user_approval: false,
			})
			.eq('id', currentPost.id)
			.select()

		if (updatedPost.error) return logger.fatalError(ErrorCodes.db_update_failed, updatedPost.error)
		if (!updatedPost.data || updatedPost.data.length === 0)
			return logger.fatalError(
				ErrorCodes.db_update_failed,
				`Update post ${currentPost.id} failed.`,
			)

		/** Response */
		logger.error(
			ErrorCodes.post_rejected,
			`Duplicate checks has rejected the post ${currentPost.id} of user ${currentPost.user_id}.`,
		)
		return new Response(JSON.stringify('ok'), { headers: { 'Content-Type': 'application/json' } })
	}

	/** Post approved */
	const updatedPost = await supabaseService
		.from('post')
		.update({ moderation: 'unique' })
		.eq('id', currentPost.id)
		.select()
	if (updatedPost.error) return logger.fatalError(ErrorCodes.post_update_failed, updatedPost.error)
	if (!updatedPost.data || updatedPost.data.length === 0)
		return logger.fatalError(ErrorCodes.post_update_failed, `Update of the post ${currentPost.id} with status 'approved' has failed.`)

	/** Response */
	logger.success(`Post ${currentPost.id} from user ${currentPost.user_id} has passed the duplicate stage.`)
	return new Response(JSON.stringify('ok'), { headers: { 'Content-Type': 'application/json' } })
}
