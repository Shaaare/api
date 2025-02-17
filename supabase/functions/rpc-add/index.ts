import 'https://esm.sh/@supabase/functions-js/src/edge-runtime.d.ts'
import { JsonRpcProvider } from 'npm:ethers@6.12.1'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { encrypt } from '../utils/functions/aes-256.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { checkFallbacks } from '../utils/blockchain/functions/check-fallbacks.ts'
import { corsHeaders } from '../_shared/cors.ts'
import { RpcInsert, RpcRecord } from '../utils/types/common-types.ts'

// Setup type definitions for built-in Supabase Runtime APIs
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'

const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits

interface IRpcAddRequest {
	chainId: number
	chainName?: string
  urlRpc: string
  urlRpcFallback1?: string
  urlRpcFallback2?: string
  isEnabled: boolean
	nativeTokenDecimalPlaces: number
	nativeTokenName: string
	nativeTokenSymbol: string
	gasStationUrl?: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `rpc-add` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, 'Unauthorized')

		const { chainId, chainName, urlRpc, urlRpcFallback1, urlRpcFallback2, isEnabled, nativeTokenDecimalPlaces, nativeTokenName, nativeTokenSymbol, gasStationUrl } = await req.json() as IRpcAddRequest
		if (!chainId) return logger.fatalWarn(ErrorCodes.bad_request, `"chainId" is required!`)
		if (!urlRpc) return logger.fatalWarn(ErrorCodes.bad_request, `"urlRpc" is required!`)

		/** Check Fallbacks RPC */
		const provider = new JsonRpcProvider(urlRpc)
		const fallbacks: string[] = []
		if (urlRpcFallback1) fallbacks.push(urlRpcFallback1)
		if (urlRpcFallback2) fallbacks.push(urlRpcFallback2)
		const isFallbacksChecked = await checkFallbacks({ provider, fallbacks, logger })
		if (!isFallbacksChecked) return logger.fatalError(ErrorCodes.bad_request, `Fallbacks RPC are not the same chainId. Main RPC chain id: ${chainId}`)

		/** Check rpcs chain id */
		const bigintChainId = BigInt(chainId)
		const network = await provider.getNetwork()
		if (network.chainId !== bigintChainId) return logger.fatalError(ErrorCodes.bad_request, `RPC chainId ${network.chainId} is not equal to: ${chainId}`)
		const networkFallback1 = urlRpcFallback1 ? await new JsonRpcProvider(urlRpcFallback1).getNetwork() : null
		if (networkFallback1 && networkFallback1.chainId !== bigintChainId) return logger.fatalError(ErrorCodes.bad_request, `RPC chainId ${networkFallback1.chainId} is not equal to: ${chainId}`)
		const networkFallback2 = urlRpcFallback2 ? await new JsonRpcProvider(urlRpcFallback2).getNetwork() : null
		if (networkFallback2 && networkFallback2.chainId !== bigintChainId) return logger.fatalError(ErrorCodes.bad_request, `RPC chainId ${networkFallback2.chainId} is not equal to: ${chainId}`)

		const url = encrypt({ data: urlRpc, AES_KEY, AES_AAD })
		const url_fallback_1 = urlRpcFallback1 ? encrypt({ data: urlRpcFallback1, AES_KEY, AES_AAD }) : null
		const url_fallback_2 = urlRpcFallback2 ? encrypt({ data: urlRpcFallback2, AES_KEY, AES_AAD }) : null
		const gas_station_url = gasStationUrl ? encrypt({ data: gasStationUrl, AES_KEY, AES_AAD }) : null

		const newRpc: RpcInsert = {
			chain_id: chainId,
			chain_name: chainName,
			url,
			url_fallback_1,
			url_fallback_2,
			is_enabled: isEnabled,
			native_token_decimal_places: nativeTokenDecimalPlaces,
			native_token_name: nativeTokenName,
			native_token_symbol: nativeTokenSymbol,
			gas_station_url,
		}

		const { data, error } = await supabaseService
			.from('rpc')
			.insert([ newRpc ])
			.select()

		if (error) return logger.fatalError(ErrorCodes.db_insert_failed, error)
		if (!data || data.length === 0) return logger.fatalError(ErrorCodes.db_insert_failed, 'No data returned')

		let rpcs: RpcRecord[] = []
		if (data.length > 0) {
			rpcs = data
			for(const rpc of data) {
				logger.success(`New RPC with chainId ${chainId} inserted with id ${rpc.id}`)
			}
		}

		return new Response(
			JSON.stringify(rpcs),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
