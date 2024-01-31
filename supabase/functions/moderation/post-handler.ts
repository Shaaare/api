import { supabaseService } from '../utils/database/supabase-client.ts'
import { ModerationResponse } from './check-moderation.ts'
import { PostRecord } from '../utils/types/common-types.ts'

export const postHandler = async (
	currentPost: PostRecord,
	moderationResponse: ModerationResponse,
	path: string
): Promise<boolean> => {
	console.info(`Post ${currentPost.id} from user ${currentPost.user_id} gets: %o`, moderationResponse.labels)
	
	if (!moderationResponse.isValid) {
		/** Delete image of storage */ 
		const deletedMedia = await supabaseService.storage.from('global').remove([path])
		if(deletedMedia.data) console.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)
		if(deletedMedia.error) console.error('Media deletion of post %s failed with %o', currentPost.id, deletedMedia.error)
		/** Update the post */
		const updatedPost = await supabaseService
			.from('post')
			.update({
				moderation: 'rejected',
				media_url: null,
				score: null,
			}).eq('id', currentPost.id)
		if(updatedPost.error) console.error('Update of post %s failed with %o', currentPost.id, updatedPost.error)
		/** Success log */
		console.info(`Moderation failed for post ${currentPost.id} of user ${currentPost.user_id}`)
		return false
		
	}

	/** Valid Moderation */
	/** Update value post */
	const updatedPost = await supabaseService
		.from('post')
		.update({ 
			rekognition_response: JSON.stringify(moderationResponse.labels),
			moderation: 'approved', 
		})
		.eq('id', currentPost.id)
		.select()
	if(updatedPost.error) console.error('Upadate of post %s failed with %o', currentPost.id, updatedPost)
	/** Success log */
	console.info(`Post ${currentPost.id} from user ${currentPost.user_id} has passed the moderation stage.`)
	/** trigger Score EF */
	supabaseService.functions.invoke('score', {
		body: { table: 'post', url: currentPost.media_url, id: currentPost.id },
	})
	return true
}
