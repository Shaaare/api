import 'https://esm.sh/@supabase/functions-js/src/edge-runtime.d.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { decrypt } from '../utils/functions/aes-256.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits

type RpcListResponse = {
  id: number
  chain_id: number | null
  url: string | null
  url_fallback_1: string | null
  url_fallback_2: string | null
  enabled: boolean | null
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `rpc-list` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		const { data, error } = await supabaseService
			.from('rpc')
			.select('*')
		if (error) return logger.fatalError(ErrorCodes.db_insert_failed, error)
		if (!data || data.length === 0) return logger.fatalError(ErrorCodes.db_insert_failed, 'Data not found.')

		/** Decryption and format response */
		const rpcList: RpcListResponse[] = data.map((rpc) => {
			const decryptedRpc: RpcListResponse = {
				id: rpc.id,
				chain_id: rpc.chain_id,
				url: rpc.url ? decrypt({ data: rpc.url, AES_KEY, AES_AAD }) : null,
				url_fallback_1: rpc.url_fallback_1 ? decrypt({ data: rpc.url_fallback_1, AES_KEY, AES_AAD }) : null,
				url_fallback_2: rpc.url_fallback_2 ? decrypt({ data: rpc.url_fallback_2, AES_KEY, AES_AAD }) : null,
				enabled: rpc.enabled,
			}
			return decryptedRpc
		})

		return new Response(
			JSON.stringify(rpcList),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
