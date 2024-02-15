import { supabaseService } from '../utils/database/supabase-client.ts'
import { ModerationResponse } from './check-moderation.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'

export const postHandler = async (
	currentPost: PostRecord,
	moderationResponse: ModerationResponse,
	path: string
): Promise<Response> => {
	Logger.info(`Post ${currentPost.id} from user ${currentPost.user_id}: moderation label(s): ${moderationResponse.labels}`)
	
	if (!moderationResponse.isValid) {
		/** Delete image of storage */ 
		const deletedMedia = await supabaseService.storage.from('global').remove([path])
		if(deletedMedia.error) Logger.error(ErrorCodes.storage_error, deletedMedia.error)
		if(deletedMedia.data) Logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

		/** Post rejected */
		const updatedPost = await supabaseService
			.from('post')
			.update({
				moderation: 'rejected',
				media_url: null,
				score: null,
			})
			.eq('id', currentPost.id)
			.select()
		if(updatedPost.error) return Logger.fatalError(ErrorCodes.db_update_failed, updatedPost.error)
		if (!updatedPost.data || updatedPost.data.length === 0) return Logger.fatalError(ErrorCodes.db_update_failed, `Update post ${currentPost.id} failed with status rejected.`)

		/** Response */
		Logger.warn(ErrorCodes.post_rejected, `Moderation as rejected the post ${currentPost.id} of user ${currentPost.user_id}.`)
		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	}

	/** Post approved */
	const updatedPost = await supabaseService
		.from('post')
		.update({ 
			rekognition_response: JSON.stringify(moderationResponse.labels),
			moderation: 'approved', 
		})
		.eq('id', currentPost.id)
		.select()
	if(updatedPost.error) return Logger.fatalError(ErrorCodes.db_update_failed, updatedPost.error)
	if (!updatedPost.data || updatedPost.data.length === 0) return Logger.fatalError(ErrorCodes.db_update_failed, `Post ${currentPost.id} 'approved' status update failed.`)
	
	/** Response */
	Logger.success(`Post ${currentPost.id} from user ${currentPost.user_id} has passed the moderation stage.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}
