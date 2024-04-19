import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { processClearPostBucket } from './process-clear-post-bucket.ts'
import { processClearUserBucket } from './process-clear-user-bucket.ts'

const API_URL = Deno.env.get('API_URL') || undefined

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `storage-clear-bucket` EF')

	if (!API_URL) return logger.fatalError(ErrorCodes.internal_server_error, 'API_URL is undefined.')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		/** Delete user files not used */
		processClearUserBucket({ supabase: supabaseService, logger })
			.then(() => {})
			.catch((e) => {
				logger.fatalError(ErrorCodes.internal_server_error, e)
			})

		/** Delete post files not used */
		processClearPostBucket({ supabase: supabaseService, logger })
			.then(() => {})
			.catch((e) => {
				logger.fatalError(ErrorCodes.internal_server_error, e)
			})

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
