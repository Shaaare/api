import { ModerationLabel } from 'https://esm.sh/@aws-sdk/client-rekognition@3.569.0'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ModerationResponse } from './check-moderation.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { deleteImage } from '../utils/functions/delete-image.ts'
import { deleteProfilePictureVectors } from '../utils/functions/delete-vectors.ts';

export const userPictureHandler = async (
	userRecord: UserRecord,
	moderationResponse: ModerationResponse,
	logger: Logger,
): Promise<Response> => {
	const labels: ModerationLabel[] = moderationResponse.labels?.length > 0 ? moderationResponse.labels : []
	logger.info(`User ${userRecord.id} profile picture has ${labels.length} moderation label(s)`)
	if (labels) logger.debug({ labels })

	if (!moderationResponse.isValid) {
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
				profile_pic: null,
				profile_pic_score: null,
				profile_pic_moderation: 'rejected',
			})
			.eq('id', userRecord.id)
			.select()
		if (updatedUser.error) return logger.fatalError(ErrorCodes.db_update_failed, updatedUser.error)
		if (!updatedUser.data || updatedUser.data.length === 0)
			return logger.fatalError(ErrorCodes.user_update_failed, `Update of the user ${userRecord.id} with status 'rejected' has failed.`)

		/** Response */
		return logger.fatalError(ErrorCodes.profile_pic_rejected, `Moderation EF has rejected the profile picture of user ${userRecord.id}.`)
	}

	/** Profile picture approved */
	const updatedUser = await supabaseService
		.from('user')
		.update({
			profile_pic_moderation: 'approved',
		})
		.eq('id', userRecord.id)
		.select()
	if (updatedUser.error) return logger.fatalError(ErrorCodes.user_update_failed, updatedUser.error)
	if (!updatedUser.data || updatedUser.data.length === 0)
		return logger.fatalError(ErrorCodes.user_update_failed, `Update of the user ${userRecord.id} with status 'approved' has failed.`)

	/** Response */
	logger.success(`Profile picture of user ${userRecord.id} is approved.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}
