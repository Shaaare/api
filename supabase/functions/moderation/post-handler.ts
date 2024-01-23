import { supabaseService } from '../utils/database/supabase-client.ts'
import { ModerationResponse } from './check-moderation.ts'
import { PostRecord } from '../utils/types/common-types.ts'

export const postHandler = async (
	currentPost: PostRecord,
	moderationResponse: ModerationResponse,
): Promise<boolean> => {
	console.info(`Post ${currentPost.id} from user ${currentPost.user_id} gets: %o`, moderationResponse.labels)

	if (!moderationResponse.isValid) {
		/** Get filename and path */
		const filenameRegex = /\/([^/]+\.\w+)(\?|$)/
		const path = `post/${currentPost.id}/photos/`
		const match = currentPost.media_url.match(filenameRegex)
		if (match && match[1]) {
			const filename = match[1]
			
			/** Delete image of storage */ 
			const deletedMedia = await supabaseService.storage.from('global').remove([`${path}${filename}`])
			console.info({ deletedMedia })
			if(deletedMedia.error) console.error('Media deletion of post %s failed with %o', currentPost.id, deletedMedia.error)
			/** Delete the post */
			const deletedPost = await supabaseService.from('post').delete().eq('id', currentPost.id)
			if(deletedPost.error) console.error('Deletion of post %s failed with %o', currentPost.id, deletedPost.error)
			/** Success log */
			console.info(`Moderation failed for post ${currentPost.id} of user ${currentPost.user_id}, the post and his media has been deleted.`)
			return false
		}
	}

	/** Valid Moderation */
	/** Update value post */
	const updatedPost = await supabaseService
		.from('post')
		.update({ rekognition_response: JSON.stringify(moderationResponse.labels) })
		.eq('id', currentPost.id)
		.select()
	if(updatedPost.error) console.error('Upadate of post %s failed with %o', currentPost.id, updatedPost)
	/** Success log */
	console.info(`Post ${currentPost.id} from user ${currentPost.user_id} has passed the moderation stage.`)
	/** trigger Score EF */
	await supabaseService.functions.invoke('score', {
		body: { table: 'post', url: currentPost.media_url, id: currentPost.id },
	})
	return true
}
