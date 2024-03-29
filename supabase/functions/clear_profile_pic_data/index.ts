import { User } from 'npm:@supabase/supabase-js@2.39.7'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { UserUpdate } from '../utils/types/common-types.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `donate` EF')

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

		/** Update user data */
		const newValues: UserUpdate = {
			profile_pic: null,
			profile_pic_score: null,
			profile_pic_moderation: null,
			scoring_reason: null,
			scoring_response: null,
			analysis_response: null,
		}

		const updateResponse = await supabase
			.from('user')
			.update(newValues)
			.eq('auth_id', authUser.id)
			.select()
		if (updateResponse && updateResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, updateResponse.error)
		if (!updateResponse || !updateResponse.data || updateResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, `Reset user profile picture data has failed.`)

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e.message)
	}
})
