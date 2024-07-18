import 'https://esm.sh/@supabase/functions-js/src/edge-runtime.d.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { decrypt, encrypt } from '../utils/functions/aes-256.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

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

		// TODO: Implement your function here
		const { chainId, urlRpc, urlRpcFallback1, urlRpcFallback2, enabled } = await req.json() as IRpcAddRequest
		if (!chainId) return logger.fatalWarn(ErrorCodes.bad_request, `"chainId" is required!`)
		if (!urlRpc) return logger.fatalWarn(ErrorCodes.bad_request, `"urlRpc" is required!`)

		logger.debug({ chainId, urlRpc, urlRpcFallback1, urlRpcFallback2, enabled })

		const url = encrypt(urlRpc)
		const url_fallback_1 = urlRpcFallback1 ? encrypt(urlRpcFallback1) : null
		const url_fallback_2 = urlRpcFallback2 ? encrypt(urlRpcFallback2) : null

		logger.debug({ chainId, url, url_fallback_1, url_fallback_2 })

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
				logger.success(`New RPC inserted with id ${rpc.id}`)
			}
		}

		// const urlDecrypted = decrypt(url)
		// const urlFallback1Decrypted = url_fallback_1 ? decrypt(url_fallback_1) : null
		// const urlFallback2Decrypted = url_fallback_2 ? decrypt(url_fallback_2) : null

		// logger.debug({ chain_id, urlDecrypted, urlFallback1Decrypted, urlFallback2Decrypted, enabled })

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
