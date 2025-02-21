import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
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
	chain_name: string | null
  url: string | null
  url_fallback_1: string | null
  url_fallback_2: string | null
  is_enabled: boolean | null
	native_token_decimal_places: number
	native_token_name: string
	native_token_symbol: string
	gas_station_url: string | null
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
		const rpcList: RpcListResponse[] = data.map(({
			id,
			chain_id,
			chain_name,
			url, url_fallback_1,
			url_fallback_2,
			is_enabled,
			native_token_decimal_places,
			native_token_name,
			native_token_symbol,
			gas_station_url,
		}) => {
			const decryptedRpc: RpcListResponse = {
				id,
				chain_id,
				chain_name: chain_name ? chain_name : null,
				url: url ? decrypt({ data: url, AES_KEY, AES_AAD }) : null,
				url_fallback_1: url_fallback_1 ? decrypt({ data: url_fallback_1, AES_KEY, AES_AAD }) : null,
				url_fallback_2: url_fallback_2 ? decrypt({ data: url_fallback_2, AES_KEY, AES_AAD }) : null,
				is_enabled,
				native_token_decimal_places,
				native_token_name,
				native_token_symbol,
				gas_station_url: gas_station_url ? decrypt({ data: gas_station_url, AES_KEY, AES_AAD }) : null,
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
