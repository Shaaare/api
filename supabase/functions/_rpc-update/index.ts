import 'https://esm.sh/@supabase/functions-js/src/edge-runtime.d.ts'
import { JsonRpcProvider } from 'npm:ethers@6.12.1'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { encrypt } from '../utils/functions/aes-256.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { checkFallbacks } from '../utils/blockchain/functions/check-fallbacks.ts'
import { RpcUpdate } from '../utils/types/common-types.ts'
import { corsHeaders } from '../_shared/cors.ts'

const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits

interface IRpcUpdateRequest {
	id: number
	chainId?: number
	chainName?: string
  urlRpc?: string
  urlRpcFallback1?: string | null
  urlRpcFallback2?: string | null
  isEnabled?: boolean
	nativeTokenDecimalPlaces?: number
	nativetokenName?: string
	nativetokenSymbol?: string
	gasStationUrl?: string | null

}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `rpc-update` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		const { id, chainId, chainName, urlRpc, urlRpcFallback1, urlRpcFallback2, isEnabled, nativeTokenDecimalPlaces, nativetokenName, nativetokenSymbol, gasStationUrl } = await req.json() as IRpcUpdateRequest
		if (!id) return logger.fatalWarn(ErrorCodes.bad_request, `"id" is required!`)
		if (
			chainName !== undefined &&
			urlRpc !== undefined &&
			urlRpcFallback1 !== undefined &&
			urlRpcFallback2 !== undefined &&
			isEnabled !== undefined &&
			nativeTokenDecimalPlaces !== undefined &&
			nativetokenName !== undefined &&
			nativetokenSymbol !== undefined &&
			gasStationUrl !== undefined
		) return logger.fatalWarn(ErrorCodes.bad_request, `At least one field is required!`)

		/** Check Fallbacks RPC */
		const provider = new JsonRpcProvider(urlRpc)
		const fallbacks: string[] = []
		if (urlRpcFallback1) fallbacks.push(urlRpcFallback1)
		if (urlRpcFallback2) fallbacks.push(urlRpcFallback2)
		const isFallbacksChecked = await checkFallbacks({ provider, fallbacks, logger })
		logger.debug({ isFallbacksChecked })
		if (!isFallbacksChecked) return logger.fatalError(ErrorCodes.bad_request, `Fallbacks RPC are not the same chainId. Main RPC chain id: ${chainId}`)

		const url = urlRpc ? encrypt({ data: urlRpc, AES_KEY, AES_AAD }) : undefined
		const url_fallback_1 = urlRpcFallback1 ? encrypt({ data: urlRpcFallback1, AES_KEY, AES_AAD }) : undefined
		const url_fallback_2 = urlRpcFallback2 ? encrypt({ data: urlRpcFallback2, AES_KEY, AES_AAD }) : undefined
		const gas_station_url = gasStationUrl ? encrypt({ data: gasStationUrl, AES_KEY, AES_AAD }) : undefined

		const values: RpcUpdate = {}
		if (chainName !== undefined) values.chain_name = chainName
		if (urlRpc !== undefined) values.url = url
		if (urlRpcFallback1 !== undefined) values.url_fallback_1 = url_fallback_1
		if (urlRpcFallback2 !== undefined) values.url_fallback_2 = url_fallback_2
		if (isEnabled !== undefined) values.is_enabled = isEnabled
		if (nativeTokenDecimalPlaces !== undefined) values.native_token_decimal_places = nativeTokenDecimalPlaces
		if (nativetokenName !== undefined) values.native_token_name = nativetokenName
		if (nativetokenSymbol !== undefined) values.native_token_symbol = nativetokenSymbol
		if (gasStationUrl !== undefined) values.gas_station_url = gas_station_url

		const { data, error } = await supabaseService
			.from('rpc')
			.update(values)
			.eq('id', id)
			.select()

		if (error) return logger.fatalError(ErrorCodes.db_insert_failed, error)
		if (!data || data.length === 0) return logger.fatalError(ErrorCodes.db_insert_failed, 'No data returned')
		if (data.length > 0) {
			for(const rpc of data) {
				logger.success(`RPC with chainId ${chainId} has updated on id: ${rpc.id}`)
			}
		}

		return new Response(
			JSON.stringify('ok'),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
