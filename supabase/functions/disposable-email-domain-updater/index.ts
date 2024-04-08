import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { DisposableEmailDomainInsert } from '../utils/types/common-types.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

const DISPOSABLE_EMAIL_DOMAINS_URL = Deno.env.get('DISPOSABLE_EMAIL_DOMAINS_URL')
const DISPOSABLE_EMAIL_DOMAINS_BATCH_SIZE = parseInt(Deno.env.get('DISPOSABLE_EMAIL_DOMAINS_BATCH_SIZE') || '25000')
const API_URL = Deno.env.get('API_URL')

const loadFile = (url: string) => {
	return fetch(url)
		.then((response) => {
			if (!response.ok) throw new Error(`Failed to fetch file: ${response.statusText}`)
			return response.json() as Promise<string[]>
		})
}

function batching<T>(tb: T[], quantity: number) {
	const batches: T[][] = []
	for (let i = 0; i < tb.length; i += quantity) {
		batches.push(tb.slice(i, i + quantity))
	}
	return batches
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `disposable-email-domain` EF')

	if (!DISPOSABLE_EMAIL_DOMAINS_URL) return logger.fatalError(ErrorCodes.internal_server_error, 'DISPOSABLE_EMAIL_DOMAINS_URL is not defined')
	if (!API_URL) return logger.fatalError(ErrorCodes.internal_server_error, 'API_URL is not defined')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		/** Load domain list from json file */
		let domainsData: string[]
		try {
			logger.debug({ DISPOSABLE_EMAIL_DOMAINS_URL })
			domainsData = await loadFile(DISPOSABLE_EMAIL_DOMAINS_URL)
		} catch (e) {
			return logger.fatalError(ErrorCodes.file_load_failed, e)
		}
		if (domainsData.length === 0) return logger.fatalWarn(ErrorCodes.disposable_email_domain_not_found)

		/** Load domain list from database */
		const domainsResponse = await supabaseService
			.from('disposable_email_domain')
			.select('*')
		if (domainsResponse.error) return logger.fatalError(ErrorCodes.disposable_email_domain_select_failed, domainsResponse.error)

		/** Format data */
		const domains: DisposableEmailDomainInsert[] = []
		for (let i = 0; i < domainsData.length; i++) {
			domains.push({
				domain: domainsData[i],
			})
		}

		/** Split data in batches with 25000 on each */
		const domainsBatches = batching<DisposableEmailDomainInsert>(domains, DISPOSABLE_EMAIL_DOMAINS_BATCH_SIZE)
		logger.info(`There are ${domainsData.length} domains in ${domainsBatches.length} batches.`)

		/** Call EF to process each batches */
		const bearer = req.headers.get('authorization') || ''
		let count = 0
		for (const domainsBatche of domainsBatches) {
			await fetch(`${API_URL}/functions/v1/disposable-email-domain-updater-batch-processing`, {
				method: 'POST',
				body: JSON.stringify(domainsBatche),
				headers: {
					'Content-Type': 'application/json',
					'Authorization': bearer,
				},
			})
			count++
			logger.info(`Batch ${count} with ${domainsBatche.length} domains has processed.`)
		}

		logger.success(`${domainsData.length} disposable email domains has processed.`)

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
