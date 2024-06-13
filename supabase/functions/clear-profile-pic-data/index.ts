import { User } from 'npm:@supabase/supabase-js@2.43.1'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createUserClient, getAuthUser, supabaseService } from '../utils/database/supabase-client.ts'
import { UserUpdate } from '../utils/types/common-types.ts'
import { deleteImage } from '../utils/functions/delete-image.ts'
import { deleteProfilePictureVectors, deleteProfilePictureOriginalVectors } from '../utils/functions/delete-vectors.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `clear-profile-pic-data` EF')

	try {
		/** Authenticate user */
		let authUser: User
		const supabase = createUserClient(req)
		if (!supabase) return logger.fatalError(ErrorCodes.unauthorized, 'Cannot initialize Supabase client.')
		try {
			authUser = await getAuthUser(supabase, req)
		} catch (e) {
			return logger.fatalError(ErrorCodes.unauthorized, e)
		}
		logger.debug(`User uuid: ${authUser.id}`)

		/** User data */
		const userDbResponse = await supabase
			.from('user')
			.select()
			.eq('auth_id', authUser.id)
		if (userDbResponse && userDbResponse.error) return logger.fatalError(ErrorCodes.user_not_found, userDbResponse.error)
		if (!userDbResponse || !userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_not_found)
		const user = userDbResponse.data[0]
		const { retries_first_time_profile_pic, retries_profile_pic, max_profile_pic_per_day } = user

		if (!retries_first_time_profile_pic) return logger.fatalError(ErrorCodes.bad_request, `'retries_first_time_profile_pic' is empty.`)
		const retriesFirstTimeFromDBInSec = new Date(retries_first_time_profile_pic).getTime() / 1000
		const nowInSec = Date.now() / 1000
		const diffInSec = Math.round(nowInSec) - Math.round(retriesFirstTimeFromDBInSec)

		if (retries_profile_pic >= max_profile_pic_per_day && diffInSec <= 86400) return logger.fatalError(ErrorCodes.profile_pic_retries_exceeded, `User ${user.id} profile picture retries has exceeded today (${retries_profile_pic}/${max_profile_pic_per_day}).`)

		/** Update user data */
		const newValues: UserUpdate = {
			profile_pic: null,
			profile_pic_score: null,
			profile_pic_moderation: null,
			profile_pic_updated_at: new Date().toISOString(),
			scoring_reason: null,
			scoring_response: null,
			analysis_response: null,
			has_user_approval: false,
		}

		const updateResponse = await supabase
			.from('user')
			.update(newValues)
			.eq('auth_id', authUser.id)
			.select()
		if (updateResponse && updateResponse.error) return logger.fatalError(ErrorCodes.user_update_failed, updateResponse.error)
		if (!updateResponse || !updateResponse.data || updateResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, `Reset user profile picture data has failed.`)

		/** Delete old profile_pic  */
		if (user.profile_pic && user.profile_pic !== '') {
			/** Vectors */
			try {
				await deleteProfilePictureVectors({ userId: user.id, path: user.profile_pic, supabase: supabaseService, logger })
			} catch (e) { logger.error(ErrorCodes.media_vector_delete_failed, e) }
			/** File */
			try {
				await deleteImage({ url: user.profile_pic, type: 'user', supabase: supabaseService, logger })
			} catch (e) { logger.error(ErrorCodes.storage_error, e) }
		}
		/** Delete old profile_pic_original  */
		if (user.profile_pic_original && user.profile_pic_original !== '') {
			/** Vectors */
			try {
				await deleteProfilePictureOriginalVectors({ userId: user.id, path: user.profile_pic_original, supabase: supabaseService, logger })
			} catch (e) { logger.error(ErrorCodes.media_vector_delete_failed, e) }
			/** File */
			try {
				await deleteImage({ url: user.profile_pic_original, type: 'user', supabase: supabaseService, logger })
			} catch (e) { logger.error(ErrorCodes.storage_error, e) }
		}

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e.message)
	}
})
