import { User } from 'npm:@supabase/supabase-js@2.42.7'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `_transactions` EF')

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

	const selectResponse = await supabase.from('transaction').select('*')
	const { data } = selectResponse

	return new Response(JSON.stringify(data), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
})
