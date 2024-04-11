import { supabaseService } from '../utils/database/supabase-client.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'

export const userPictureHandler = async (
	userRecord: UserRecord,
	userOldRecord: UserRecord,
	path: string,
	isUnique: boolean,
	newVectorIds: number[],
	logger: Logger,
): Promise<Response> => {
	if (!isUnique) {
		if (newVectorIds && newVectorIds.length > 0) {
			/** Delete vectors */
			const deletedVectors = await supabaseService
				.from('media_vector')
				.delete()
				.in('id', newVectorIds)
				.select()
			if (deletedVectors.error) logger.error(ErrorCodes.db_delete_failed, deletedVectors.error)
			if (!deletedVectors.data || deletedVectors.data.length === 0)
				logger.warn(ErrorCodes.db_delete_failed, `No vector was deleted for the picture of the user ${userRecord.id}.`)
			if (deletedVectors.data)
				logger.info(`Vectors ${newVectorIds} of user ${userRecord.id} has been deleted from media_vectors table.`)
		}

		/** Delete image of storage */
		const deletedMedia = await supabaseService.storage.from('global').remove([path])
		if (deletedMedia.error) logger.error(ErrorCodes.storage_error, deletedMedia.error)
		if (deletedMedia.data) logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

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
		if (!updatedUser.data || updatedUser.data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `User ${userRecord.id} 'rejected' status update failed.`) //TODO: Improve the logger message

		/** Response */
		return logger.fatalError(ErrorCodes.profile_pic_rejected, `Duplicate checks has rejected the profile picture of user ${userRecord.id}.`)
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
	if (!updatedUser.data || updatedUser.data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `User ${userRecord.id} 'approved' status update failed.`) //TODO: Improve the logger message

	/** Response */
	logger.success(`Profile picture of user ${userRecord.id} has passed the duplicate stage.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}
