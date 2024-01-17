import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { ModerationResponse } from './moderation.ts'
import { UserRecord } from './types.ts'

export const userPictureHandler = async (
	userRecord: UserRecord,
	moderationResponse: ModerationResponse,
): Promise<Response> => {
	console.log(`User ${userRecord.id} picture gets: %o`, moderationResponse.labels)

	if (!moderationResponse.isValid) {
		const profile_pic = userRecord.profile_pic as string
		// Get filename and path
		const filenameRegex = /\/([^/]+\.\w+)(\?|$)/
		const path = `user_profile/${userRecord.id}/photo/`
		const match = profile_pic.match(filenameRegex)
		console.log({ path, match })
		if (match && match[1]) {
			const filename = match[1]
			
			// Delete image of storage
			const deletedMedia = await supabaseService.storage.from('global').remove([`${path}${filename}`])
			console.info({ deletedMedia })
			if(deletedMedia.error) throw new Error(deletedMedia.error.message)

			// Error
			const errorMessage = `Moderation failed for picture of User ${userRecord.id}, his media has been deleted.`
			return ErrorResponse(ErrorCodes.moderation_failed, errorMessage, 403)

		}
	}

	/** Valid Moderation */
	console.log(`Picture of user ${userRecord.id} passed the moderation.`)
	// trigger Score EF
	await supabaseService.functions.invoke('score', {
		body: { table: 'user', url: userRecord.profile_pic, id: userRecord.id },
	})
	return new Response(JSON.stringify({ moderation: moderationResponse.isValid }), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
}
