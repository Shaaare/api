import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { corsHeaders } from '../_shared/cors.ts'
import { addAbi } from '../utils/blockchain/functions/add-abi.ts'

// Setup type definitions for built-in Supabase Runtime APIs
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'

interface IAbiAddRequest {
	abi: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `abi-add` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		const { abi: abiString } = await req.json() as IAbiAddRequest
		if (!abiString) return logger.fatalWarn(ErrorCodes.bad_request, 'ABI is required.')

		/** Add or get ABI from database if already exist */
		const abi = await addAbi({ abi: abiString, supabase: supabaseService })

		return new Response(
			JSON.stringify(abi),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
