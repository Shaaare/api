import 'https://esm.sh/@supabase/functions-js/src/edge-runtime.d.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { encrypt } from '../utils/functions/aes-256.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits

interface IRpcAddRequest {
	chainId: number
  urlRpc: string
  urlRpcFallback1?: string
  urlRpcFallback2?: string
  enabled: boolean
}


Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `rpc-add` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		const { chainId, urlRpc, urlRpcFallback1, urlRpcFallback2, enabled } = await req.json() as IRpcAddRequest
		if (!chainId) return logger.fatalWarn(ErrorCodes.bad_request, `"chainId" is required!`)
		if (!urlRpc) return logger.fatalWarn(ErrorCodes.bad_request, `"urlRpc" is required!`)

		const url = encrypt({ data: urlRpc, AES_KEY, AES_AAD })
		const url_fallback_1 = urlRpcFallback1 ? encrypt({ data: urlRpcFallback1, AES_KEY, AES_AAD }) : null
		const url_fallback_2 = urlRpcFallback2 ? encrypt({ data: urlRpcFallback2, AES_KEY, AES_AAD }) : null

		const { data, error } = await supabaseService
			.from('rpc')
			.insert([
				{ chain_id: chainId, url, url_fallback_1, url_fallback_2, enabled },
			])
			.select()

		if (error) return logger.fatalError(ErrorCodes.db_insert_failed, error)
		if (!data || data.length === 0) return logger.fatalError(ErrorCodes.db_insert_failed, 'No data returned')
		if (data.length > 0) {
			for(const rpc of data) {
				logger.success(`New RPC with chainId ${chainId} inserted with id ${rpc.id}`)
			}
		}

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
