import { supabaseService } from '../utils/database/supabase-client.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'

export const userPictureHandler = async (
	userRecord: UserRecord,
	path: string, isUnique: boolean, newEntries: number[], logger: Logger
): Promise<Response> => {
	if (!isUnique) {
	/** Delete vectors */
		const deletedVectors = await supabaseService.from('media_vector').delete().in('id', newEntries).select()
		if (deletedVectors.error) logger.fatalError(ErrorCodes.db_delete_failed, deletedVectors.error.message)
		if (deletedVectors.error) return logger.fatalError(ErrorCodes.db_update_failed, deletedVectors.error)
		if (!deletedVectors.data || deletedVectors.data.length === 0)
			return logger.fatalError(ErrorCodes.db_update_failed, `Deletion of vector for picture of user ${userRecord.id} failed.`)
		if (deletedVectors.data)
			logger.info(`Vectors ${newEntries} of user ${userRecord.id} has been deleted from media_vectors table.`)


		/** Delete image of storage */
		const deletedMedia = await supabaseService.storage.from('global').remove([path])
		if (deletedMedia.error) logger.error(ErrorCodes.storage_error, deletedMedia.error)
		if (deletedMedia.data) logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

		/** User profile pic rejected */
		const updatedUser = await supabaseService
			.from('user')
			.update({
				profile_pic: userRecord.profile_pic_original, // Revert to original ?
				profile_pic_score: userRecord.profile_pic_score_original, // Revert to original ?
				profile_pic_moderation: 'duplicate',
			})
			.eq('id', userRecord.id)
			.select()
		if (updatedUser.error) return logger.fatalError(ErrorCodes.db_update_failed, updatedUser.error)
		if (!updatedUser.data || updatedUser.data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `User ${userRecord.id} 'rejected' status update failed.`)

		/** Response */
		logger.warn(ErrorCodes.profile_pic_rejected, `Duplicate checks has rejected the profile picture of user ${userRecord.id}.`)
		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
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
	if (!updatedUser.data || updatedUser.data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `User ${userRecord.id} 'approved' status update failed.`)

	/** Response */
	logger.success(`Profile picture of user ${userRecord.id} has passed the duplicate stage.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}
