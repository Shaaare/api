import { User } from 'npm:@supabase/supabase-js@2.39.7'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { DeletionReason } from '../utils/types/common-types.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	
	logger.debug('Start `account-deletion` EF')

	try {
	/** Translations */
		const i18n = i18nInitializer()
		const MSG_AUTH_FAILED = i18n.t('user.auth-failed')
  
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

		/** User user deletion_time */
		const userDbResponse = await supabase
			.from('user')
			.update({
				deletion_time: new Date().toISOString(),
				deletion_reason: DeletionReason.user_request,
				account_status: 'deleted',
			})
			.eq('auth_id', authUser.id)
			.select()
		if (userDbResponse && userDbResponse.error) return logger.fatalError(ErrorCodes.db_update_failed, userDbResponse.error)
		if (!userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, 'User not found')
		logger.success(`User ${userDbResponse.data[0].id} deletion is scheduled.`)
  
		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})