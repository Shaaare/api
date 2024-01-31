import { supabaseService } from '../utils/database/supabase-client.ts'
import { ModerationResponse } from './check-moderation.ts'
import { UserRecord } from '../utils/types/common-types.ts'

export const userPictureHandler = async (
	userRecord: UserRecord,
	moderationResponse: ModerationResponse,
	path: string,
): Promise<boolean> => {
	console.info(`User ${userRecord.id} profile_pic moderation labels: %o`, moderationResponse.labels)
	if (!moderationResponse.isValid) {
		/** Delete image of storage */
		const deletedMedia = await supabaseService.storage.from('global').remove([path])
		
		if(deletedMedia.data) console.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)
		
		if (deletedMedia.error)
			console.error('Picture deletion of user %s failed with %o', userRecord.id, deletedMedia.error)

		/** Update the user profile pic url */
		const updatedUser = await supabaseService
			.from('user')
			.update({
				profile_pic: null,
				profile_pic_score: null,
				profile_pic_moderation: 'rejected',
			})
			.eq('id', userRecord.id)
			.select()
		if (updatedUser.error)
			console.error('Update of user %s profile picture failed with %o', userRecord.id, updatedUser.error)
		/** Success log */
		console.info(`Moderation failed for picture of User ${userRecord.id}, his media has been deleted`)
		return false
	}

	/** Update value user */
	const updatedUser = await supabaseService
		.from('user')
		.update({
			profile_pic_moderation: 'approved',
		})
		.eq('id', userRecord.id)
		.select()
	if (updatedUser.error) {
		console.error('Upadate of user %s failed with %o', userRecord.id, updatedUser)
		throw new Error(`Profile pic moderation failed for user ${userRecord.id}`)
	}
	console.info(`Picture of user ${userRecord.id} has passed the moderation stage.`)

	return true
}
