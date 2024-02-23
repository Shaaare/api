import { supabaseService } from '../database/supabase-client.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { Logger } from '../error/logger.ts'

export const resetModeration = async (table: 'post' | 'user', id: number, logger: Logger) => {
	/** Reset post moderation */
	if (table === 'post') {
		const postResponse = await supabaseService
			.from('post')
			.update({
				moderation: null,
				score: null,
				has_user_approval: false,
			})
			.eq('id', id)
			.select()
		if (postResponse.error) logger.fatalError(ErrorCodes.db_update_failed, postResponse.error)
		if (postResponse.data?.length === 0) logger.fatalError(ErrorCodes.db_update_failed, `Reset moderation status of post ${id} as failed.`)
		logger.debug(`Post ${id} moderation reset: ${postResponse.statusText}`)
	}

	/** Reset user profile_pic_moderation */
	else if (table === 'user') {
		const userResponse = await supabaseService
			.from('user')
			.update({
				profile_pic_moderation: null,
				profile_pic_score: null,
				has_user_approval: false,
			})
			.eq('id', id)
			.select()
		if (userResponse.error) logger.fatalError(ErrorCodes.db_update_failed, userResponse.error)
		if (userResponse.data?.length === 0) logger.fatalError(ErrorCodes.db_update_failed, `Reset profile_pict_moderation status of user ${id} as failed.`)
		logger.debug(`User ${id} moderation reset: ${userResponse.statusText}`)
	}
}