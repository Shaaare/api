import { ModerationLabel } from 'https://esm.sh/@aws-sdk/client-rekognition@3.525.0'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ModerationResponse } from './check-moderation.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Json } from '../utils/database/types/database.types.ts'

export const postHandler = async (
	currentPost: PostRecord,
	moderationResponse: ModerationResponse,
	path: string,
	logger: Logger,
): Promise<Response> => {
	const labels: ModerationLabel[] = moderationResponse.labels?.length > 0 ? moderationResponse.labels : []
	logger.info(`Post ${currentPost.id} from user ${currentPost.user_id} has ${labels.length} moderation label(s)`)
	if (labels) logger.debug({ labels })

	if (!moderationResponse.isValid) {
		/** Delete image of storage */
		const deletedMedia = await supabaseService.storage.from('global').remove([path])
		if(deletedMedia.error) logger.error(ErrorCodes.storage_error, deletedMedia.error)
		if(deletedMedia.data) logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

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
		if(updatedPost.error) return logger.fatalError(ErrorCodes.post_update_failed, updatedPost.error)
		if (!updatedPost.data || updatedPost.data.length === 0)
			return logger.fatalError(ErrorCodes.post_update_failed, `Update of the post ${currentPost.id} with status 'rejected' has failed.`)

		/** Response */
		return logger.fatalError(ErrorCodes.post_rejected, `Moderation EF has rejected the post ${currentPost.id} of user ${currentPost.user_id}.`)
	}
	/** Post approved */
	const updatedPost = await supabaseService
		.from('post')
		.update({
			rekognition_response: labels as Json,
			moderation: 'approved',
		})
		.eq('id', currentPost.id)
		.select()
	if(updatedPost.error) return logger.fatalError(ErrorCodes.post_update_failed, updatedPost.error)
	if (!updatedPost.data || updatedPost.data.length === 0)
		return logger.fatalError(ErrorCodes.post_update_failed, `Update of the post ${currentPost.id} with status 'approved' has failed.`)

	/** Response */
	logger.success(`Post ${currentPost.id} from user ${currentPost.user_id} has passed the moderation stage.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}
