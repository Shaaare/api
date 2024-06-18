import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `fix-clean-vectors` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		/** Delete unused profile_pic vectors */
		const response = await supabaseService
			.from('media_vector')
			.delete()
			.is('file_url', null)
			.not('user_id', 'is', null)
			.select()

		if (response.error) return logger.fatalError(ErrorCodes.post_not_found, response.error)
		logger.success({ deleted: response.data?.length || 0 })

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})