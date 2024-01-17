import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { ModerationResponse } from './moderation.ts'
import { PostRecord } from './types.ts'

export const postHandler = async (
	currentPost: PostRecord,
	moderationResponse: ModerationResponse,
): Promise<Response> => {
	console.log(`Post ${currentPost.id} from user ${currentPost.user_id} gets: %o`, moderationResponse.labels)

	if (!moderationResponse.isValid) {
		// Get filename and path
		const filenameRegex = /\/([^/]+\.\w+)(\?|$)/
		const path = `post/${currentPost.id}/photos/`
		const match = currentPost.media_url.match(filenameRegex)
		console.log({ path, match })
		if (match && match[1]) {
			const filename = match[1]
			
			// Delete image of storage
			const deletedMedia = await supabaseService.storage.from('global').remove([`${path}${filename}`])
			console.info({ deletedMedia })
			if(deletedMedia.error) throw new Error(deletedMedia.error.message)

			// Delete the post
			const deletedPost = await supabaseService.from('post').delete().eq('id', currentPost.id)
			if(deletedPost.error) throw new Error(deletedPost.error.message)
			
			// Error
			const errorMessage = `Moderation failed for post ${currentPost.id} of user ${currentPost.user_id}, the post and his media has been deleted.`
			return ErrorResponse(ErrorCodes.moderation_failed, errorMessage, 403)

		}
	}

	/** Valid Moderation */
	// Update value post
	await supabaseService
		.from('post')
		.update({ rekognition_response: JSON.stringify(moderationResponse.labels) })
		.eq('id', currentPost.id)
		.select()
	console.log(`Post ${currentPost.id} from user ${currentPost.user_id} passed the moderation.`)
	// trigger Score EF
	await supabaseService.functions.invoke('score', {
		body: { table: 'post', url: currentPost.media_url, id: currentPost.id },
	})
	return new Response(JSON.stringify({ moderation: moderationResponse.isValid }), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
}
