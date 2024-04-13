import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { DisposableEmailDomainInsert } from '../utils/types/common-types.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `disposable-email-domain-updater-batch-processing` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		/** Domain list from body request */
		const domains = await req.json() as DisposableEmailDomainInsert[]
		if (domains.length === 0) return logger.fatalWarn(ErrorCodes.disposable_email_domain_not_found)

		/** Insert or update if already exist */
		let numberAdded = 0
		const { data, error } = await supabaseService
			.from('disposable_email_domain')
			.upsert(domains, { onConflict: 'domain' })
			.select()
		if (error) logger.error(ErrorCodes.disposable_email_domain_insert_failed, error)
		if (data) numberAdded += data.length

		logger.success(`${numberAdded} disposable email domains has processed.`)

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
