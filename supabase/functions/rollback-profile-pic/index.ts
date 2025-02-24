import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { User } from 'npm:@supabase/supabase-js@2.48.1'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createUserClient } from '../utils/database/supabase-client.ts'
import { getAuthUser } from '../utils/database/supabase-client.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { LastProfilePicData } from '../utils/types/common-types.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `rollback-profile-pic` EF')

	try {
	/** Translations */
		const i18n = i18nInitializer()
		const MSG_AUTH_FAILED = i18n.t('user.auth-failed')
		const MSG_USER_NOT_FOUND = i18n.t('user.not-found')

		/** Authenticate user */
		let authUser: User
		const supabase = createUserClient(req)
		if (!supabase) return logger.fatalError(ErrorCodes.unauthorized, MSG_AUTH_FAILED)
		try {
			authUser = await getAuthUser(supabase, req, i18n)
		} catch (e) {
			return logger.fatalError(ErrorCodes.unauthorized, e)
		}
		logger.debug(`User uuid: ${authUser.id}`)

		/** User data */
		const userDbResponse = await supabase
			.from('user')
			.select('*')
			.eq('auth_id', authUser.id)
		if (!userDbResponse) return logger.fatalError(ErrorCodes.user_not_found, MSG_USER_NOT_FOUND)
		if (userDbResponse.error) return logger.fatalError(ErrorCodes.user_not_found, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_not_found, MSG_USER_NOT_FOUND)
		const user = userDbResponse.data[0]

		/** Check last_profile_pic_data datas */
		if (!user.last_profile_pic_data) return logger.fatalError(ErrorCodes.parameter_invalid, 'last_profile_pic_data is not defined.')
		const {
			profile_pic,
			profile_pic_score,
			profile_pic_moderation,
			profile_pic_updated_at,
			scoring_reason,
			analysis_response,
			scoring_response,
			has_user_approval,
		} = user.last_profile_pic_data as LastProfilePicData

		/** Update user profile_pic */
		const userUpdateResponse = await supabaseService
			.from('user')
			.update({
				profile_pic,
				profile_pic_score,
				profile_pic_moderation,
				profile_pic_updated_at,
				scoring_reason,
				analysis_response,
				scoring_response,
				has_user_approval,
			})
			.eq('id', user.id)
			.select()
		if (!userUpdateResponse) return logger.fatalError(ErrorCodes.user_update_failed, MSG_USER_NOT_FOUND)
		if (userUpdateResponse.error) return logger.fatalError(ErrorCodes.user_update_failed, userUpdateResponse.error)
		if (!userUpdateResponse.data || userUpdateResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, MSG_USER_NOT_FOUND)
		logger.debug({
			user_id: userUpdateResponse.data[0].id,
			profile_pic: userUpdateResponse.data[0].profile_pic,
			profile_pic_score: userUpdateResponse.data[0].profile_pic_score,
		})

		logger.success(`Rollback profile pic for user ${user.id} successful.`)

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
