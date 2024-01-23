import { supabaseService } from '../utils/database/supabase-client.ts'
import { ModerationResponse } from './check-moderation.ts'
import { UserRecord } from '../utils/types/common-types.ts'

export const userPictureHandler = async (
	userRecord: UserRecord,
	moderationResponse: ModerationResponse,
): Promise<boolean> => {
	console.info(`User ${userRecord.id} picture gets: %o`, moderationResponse.labels)

	if (!moderationResponse.isValid) {
		const profile_pic = userRecord.profile_pic as string
		/** Get filename and path */
		const filenameRegex = /\/([^/]+\.\w+)(\?|$)/
		const path = `user/${userRecord.id}/photo/`
		const match = profile_pic.match(filenameRegex)
		if (match && match[1]) {
			const filename = match[1]
			
			/** Delete image of storage */
			const deletedMedia = await supabaseService.storage.from('global').remove([`${path}${filename}`])
			console.info({ deletedMedia })
			if(deletedMedia.error) console.error('Picture deletion of user %s failed with %o', userRecord.id, deletedMedia.error)
			/** Update the user profile pic url */
			const updatedUser = await supabaseService
				.from('user')
				.update({ profile_pic: null })
				.eq('id', userRecord.id)
				.select()
			if(updatedUser.error) console.error('Update of user %s profile picture failed with %o', userRecord.id, updatedUser.error)
			/** Success log */
			console.info(`Moderation failed for picture of User ${userRecord.id}, his media has been deleted`)
			return false
		}
	}

	/** Valid Moderation */
	console.info(`Picture of user ${userRecord.id} has passed the moderation stage.`)
	/** trigger Score EF */
	await supabaseService.functions.invoke('score', {
		body: { table: 'user', url: userRecord.profile_pic, id: userRecord.id },
	})
	return true
}
