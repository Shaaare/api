import { supabaseService } from '../utils/database/supabase-client.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'

export const postHandler = async (currentPost: PostRecord, path: string, isUnique: boolean, newEntries: number[], logger: Logger) => {

	if (!isUnique) {
		/** Delete vectors */
		if(newEntries.length > 0) {
			const deletedVectors = await supabaseService.from('media_vector').delete().in('id', newEntries).select()
			if (deletedVectors.error) logger.fatalError(ErrorCodes.db_delete_failed, deletedVectors.error.message)
			if (deletedVectors.error) return logger.fatalError(ErrorCodes.db_update_failed, deletedVectors.error)
			if (!deletedVectors.data || deletedVectors.data.length === 0)
				return logger.fatalError(ErrorCodes.db_update_failed, `Deletion of vectors ${newEntries} for post ${currentPost.id} has failed.`)
			if (deletedVectors.data)
				logger.info(`Vectors ${newEntries} of post ${currentPost.id} has been deleted from media_vectors table.`)
		}
		/** Delete image of storage */
		const deletedMedia = await supabaseService.storage.from('global').remove([path])
		if (deletedMedia.error) logger.error(ErrorCodes.storage_error, deletedMedia.error)
		if (deletedMedia.data)
			logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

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
	if (updatedPost.error) return logger.fatalError(ErrorCodes.db_update_failed, updatedPost.error)
	if (!updatedPost.data || updatedPost.data.length === 0)
		return logger.fatalError(ErrorCodes.db_update_failed, `Post ${currentPost.id} 'approved' status update failed.`)//TODO: Improve the logger message

	/** Response */
	logger.success(`Post ${currentPost.id} from user ${currentPost.user_id} has passed the duplicate stage.`)
	return new Response(JSON.stringify('ok'), { headers: { 'Content-Type': 'application/json' } })
}
