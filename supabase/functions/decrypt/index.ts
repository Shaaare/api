import { Logger } from '../utils/error/logger.ts'
import { decrypt } from '../utils/functions/aes-256.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { corsHeaders } from '../_shared/cors.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'

// Setup type definitions for built-in Supabase Runtime APIs
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'

const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits


interface IDecryptRequest {
	data: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `decrypt` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		const { data } = await req.json() as IDecryptRequest
		if (!data) return logger.fatalError(ErrorCodes.bad_request, 'Data is required.')

		const decryptedData = decrypt({ data, AES_KEY, AES_AAD })

		return new Response(
			JSON.stringify(decryptedData),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})

