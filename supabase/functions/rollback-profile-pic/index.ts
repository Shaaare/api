import { User } from 'npm:@supabase/supabase-js@2.39.7'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createUserClient } from '../utils/database/supabase-client.ts'
import { getAuthUser } from '../utils/database/supabase-client.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

Deno.serve(async (req) => {
	const logger = new Logger()

	logger.debug('Start `rollback-profile-pic` EF')

	/** Translations */
	const i18n = i18nInitializer()
	const MSG_ALREADY_ORIGINAL = i18n.t('rollback-profile-pic.already-original')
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
	if (!userDbResponse) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
	if (userDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userDbResponse.error)
	if (!userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_select_failed, MSG_USER_NOT_FOUND)
	const user = userDbResponse.data[0]

	/** Check if already original */
	const { profile_pic, profile_pic_original, profile_pic_score, profile_pic_score_original } = user
	logger.debug({ user_id: user.id, profile_pic, profile_pic_original, profile_pic_score, profile_pic_score_original })
	if (!profile_pic_original) return logger.fatalError(ErrorCodes.parameter_invalid, 'profile_pic_original is not defined.')
	if (!profile_pic_score_original) return logger.fatalError(ErrorCodes.parameter_invalid, 'profile_pic_score_original is not defined.')
	if (profile_pic === profile_pic_original && profile_pic_score === profile_pic_score_original ) return logger.fatalError(ErrorCodes.parameter_invalid, MSG_ALREADY_ORIGINAL)

	/** Check if user has already approved */
	let has_user_approval = false
	const userTransactionResponse = await supabaseService
		.from('transaction')
		.select('*')
		.eq('user_id', user.id)
		.eq('type', 'reward_profile_pic')
		.in('status', ['success', 'pending'])
	if (userTransactionResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, userTransactionResponse.error)
	if (userTransactionResponse.data.length >= 1) has_user_approval = true

	/** Update user profile_pic */
	const userUpdateResponse = await supabaseService
		.from('user')
		.update({
			profile_pic: profile_pic_original,
			profile_pic_score: profile_pic_score_original,
			profile_pic_moderation: 'approved',
			has_user_approval,
		})
		.eq('id', user.id)
		.select()
	if (!userUpdateResponse) return logger.fatalError(ErrorCodes.db_update_failed, MSG_USER_NOT_FOUND)
	if (userUpdateResponse.error) return logger.fatalError(ErrorCodes.db_update_failed, userUpdateResponse.error)
	if (!userUpdateResponse.data || userUpdateResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, MSG_USER_NOT_FOUND)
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
})
