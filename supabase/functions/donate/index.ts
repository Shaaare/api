import { User } from 'npm:@supabase/supabase-js@2.48.1'
import { Logger } from '../utils/error/logger.ts'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { corsHeaders } from '../_shared/cors.ts'
import { IDonateRequest } from './interfaces/donate-request.interface.ts'
import { processDonate } from './process-donate.ts'
import { processPrepareDonate } from './process-prepare-donate.ts'

const DONATE_MAX_PER_DAY = parseInt(Deno.env.get('DONATE_MAX_PER_DAY') || '30')

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `donate` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
		const { functionSignature, sig, from, amount, nonce, postId } = await req.json() as IDonateRequest
		if (!postId) return logger.fatalWarn(ErrorCodes.bad_request, 'postId is required.')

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

		/** User data */
		const userDbResponse = await supabase
			.from('user')
			.select()
			.eq('auth_id', authUser.id)
		if (userDbResponse && userDbResponse.error) return logger.fatalError(ErrorCodes.user_not_found, userDbResponse.error)
		if (!userDbResponse || !userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_not_found)
		const user = userDbResponse.data[0]

		/** Prepare donate */
		if (postId && !functionSignature && !sig && !nonce) {
			if (!amount) return logger.fatalError(ErrorCodes.bad_request, 'Amount is required.')
			const data = await processPrepareDonate({ postId, amount, user, logger })
			if (!data) return logger.fatalError(ErrorCodes.donate_failed, 'Cannot prepare donate.')

			return new Response(
				JSON.stringify(data),
				{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
			)
		}

		else {
		/** Execute donate */
			const tx = await processDonate({ functionSignature, sig, nonce, postId, user, supabase, logger })
			if (!tx)  logger.error(ErrorCodes.donate_failed, 'Cannot donate.')
			else if (!tx.hash) logger.error(ErrorCodes.donate_failed, `Transaction ${tx.id} hasn't hash.`)
			else logger.success(`Donation transaction ${tx.hash.toLowerCase()} is sent.`)

			return new Response(
				JSON.stringify({
					hash: tx ? tx.hash : null,
					status: 'pending',
				}),
				{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
			)
		}
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
