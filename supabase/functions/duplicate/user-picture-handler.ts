import { supabaseService } from '../utils/database/supabase-client.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { deleteImage } from '../utils/functions/delete-image.ts'
import { deleteProfilePictureVectors } from '../utils/functions/delete-vectors.ts'
import { CheckIsDuplicateResponse } from './check-duplicate.ts'

export const userPictureHandler = async (
	userRecord: UserRecord,
	userOldRecord: UserRecord,
	check: CheckIsDuplicateResponse,
	logger: Logger,
): Promise<Response> => {
	if (!check.isUnique) {
		/** Delete image of storage */
		if (userRecord.profile_pic) {
			/** Delete vectors */
			try {
				const isDeleted = await deleteProfilePictureVectors({
					userId: userRecord.id,
					path: userRecord.profile_pic,
					supabase: supabaseService,
					logger,
				})
				if (!isDeleted) logger.warn(ErrorCodes.media_vector_not_found, `No profile_pic vectors of user ${userRecord.id} could be deleted.`)
			} catch (e) {
				logger.error(ErrorCodes.media_vector_delete_failed, e)
			}

			/** Delete file */
			try {
				await deleteImage({
					url: userRecord.profile_pic,
					type: 'user',
					supabase: supabaseService,
					logger,
				})
			} catch (e) {
				logger.error(ErrorCodes.storage_error, e)
			}
		}

		/** User profile pic rejected */
		const updatedUser = await supabaseService
			.from('user')
			.update({
				profile_pic: userOldRecord.profile_pic, // Rollback to old value
				profile_pic_score: userOldRecord.profile_pic_score, // Rollback to old value
				profile_pic_moderation: 'duplicate',
				has_user_approval: false,
			})
			.eq('id', userRecord.id)
			.select()
		if (updatedUser.error) return logger.fatalError(ErrorCodes.db_update_failed, updatedUser.error)
		if (!updatedUser.data || updatedUser.data.length === 0)
			return logger.fatalError(ErrorCodes.user_update_failed, `Update of the user ${userRecord.id} with status 'rejected' has failed.`)

		/** Response */
		return logger.fatalError(ErrorCodes.profile_pic_rejected, `Duplicate EF has rejected the profile picture of user ${userRecord.id}.`)
	}

	/** Profile picture approved */
	const updatedUser = await supabaseService
		.from('user')
		.update({
			profile_pic_moderation: 'unique',
		})
		.eq('id', userRecord.id)
		.select()
	if (updatedUser.error) return logger.fatalError(ErrorCodes.db_update_failed, updatedUser.error)
	if (!updatedUser.data || updatedUser.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, `Update of the user ${userRecord.id} with status 'approved' has failed.`)

	/** Response */
	logger.success(`Profile picture of user ${userRecord.id} is unique.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}
