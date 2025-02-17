import { config } from 'dotenv'
import { JsonRpcProvider } from 'ethers'
import { createClient } from '@supabase/supabase-js'
import { Database } from '../../supabase/functions/utils/database/types/database.types'
import { encrypt } from '../../supabase/functions/utils/functions/aes-256'

const { parsed, error } = config({ path: 'supabase/functions/.env' })

if (error) throw new Error(error.message)
if (!parsed) throw new Error('No .env file found')

const AES_KEY = parsed.AES_KEY || null
const AES_AAD = parsed.AES_AAD || null
const SUPABASE_URL = parsed.API_URL || null
const SUPABASE_SERVICE_ROLE_KEY = parsed.SUPABASE_SERVICE_ROLE_KEY || null
const BLOCKCHAIN_MATIC_PROVIDER_URI = parsed.BLOCKCHAIN_MATIC_PROVIDER_URI || null
const BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1 = parsed.BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1 || null
const BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2 = parsed.BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2 || null
const BLOCKCHAIN_GAS_STATION_URL = parsed.BLOCKCHAIN_GAS_STATION_URL || null

type CheckFallbacksParams = {
  provider: JsonRpcProvider
  fallbacks: string[]
}

const checkFallbacks = async ({ provider, fallbacks }: CheckFallbacksParams): Promise<boolean> => {
	let isChecked = true
	const network = await provider.getNetwork()
	const chainId = network.chainId
	for (const fallback of fallbacks) {
		if (fallback) {
			try {
				const fallbackProvider = new JsonRpcProvider(fallback)
				const network = await fallbackProvider.getNetwork()
				const fallbackChainId = network.chainId
				if (chainId !== fallbackChainId) {
					isChecked = false
					break
				}
			} catch (e) {
				console.error(`🔴`, e)
				isChecked = false
				break
			}
		}
	}
	return isChecked
}

const main = async () => {
	if (!SUPABASE_URL) throw new Error('SUPABASE_URL is not defined.')
	if (!SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not defined.')
	if (!BLOCKCHAIN_MATIC_PROVIDER_URI) throw new Error('BLOCKCHAIN_MATIC_PROVIDER_URI is not defined.')
	const provider = new JsonRpcProvider(BLOCKCHAIN_MATIC_PROVIDER_URI)
	const network = await provider.getNetwork()
	const chainId = parseInt(network.chainId.toString())

	/** Check Fallbacks RPC */
	const fallbacks: string[] = []
	if (BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1) fallbacks.push(BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1)
	if (BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2) fallbacks.push(BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2)
	const isFallbacksChecked = await checkFallbacks({ provider, fallbacks })
	if (!isFallbacksChecked) throw new Error(`🔴 Fallbacks RPC are not the same chainId. Main RPC chain id: ${chainId}`)

	/** Get rpc whith the same chainId in database */
	let isAlreadyAdded = false
	const supabaseService = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
	const { data, error } = await supabaseService
		.from('rpc')
		.select('*')
		.eq('chain_id', chainId)
	if (error) throw new Error(error.message)
	if (!data) throw new Error('No data found')
	if (data.length > 0) isAlreadyAdded = true

	/** Encryption */
	const encodedProviderUri = encrypt({ data: BLOCKCHAIN_MATIC_PROVIDER_URI, AES_KEY, AES_AAD })
	const encodedProviderUriFbp1 = BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1 ? encrypt({ data: BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1, AES_KEY, AES_AAD }) : null
	const encodedProviderUriFbp2 = BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2 ? encrypt({ data: BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2, AES_KEY, AES_AAD }) : null
	const encodedGasStationUrl = BLOCKCHAIN_GAS_STATION_URL ? encrypt({ data: BLOCKCHAIN_GAS_STATION_URL, AES_KEY, AES_AAD }) : null

	/** Add new RPC */
	if (!isAlreadyAdded) {
		let chain_name: string | null = null
		switch (chainId) {
			case 137:
				chain_name = 'Polygon'
				break
			case 1101:
				chain_name = 'Polygon zkEVM'
				break
			case 2442:
				chain_name = 'Cardona (Polygon zkEVM testnet)'
				break
			case 80001:
				chain_name = 'Mumbai (Polygon testnet)'
				break
			case 80002:
				chain_name = 'Amoy (Polygon testnet)'
				break
		}

		const { data, error } = await supabaseService
			.from('rpc')
			.insert([
				{
					chain_id: chainId,
					chain_name,
					url: encodedProviderUri,
					url_fallback_1: encodedProviderUriFbp1,
					url_fallback_2: encodedProviderUriFbp2,
					gas_station_url: encodedGasStationUrl,
					is_enabled: true,
					native_token_decimal_places: 18,
					native_token_name: 'Matic',
					native_token_symbol: 'MATIC',
				},
			])
			.select()

		if (error) throw new Error(error.message)
		if (!data || data.length === 0) throw new Error('🔴 No data returned.')
		if (data.length > 0) {
			for (const rpc of data) {
				console.log(`🟢 RPC (id: ${rpc.id}) added with chain id: ${chainId}`)
			}
		}
	}

	/** Update RPC */
	else {
		const { data, error } = await supabaseService
			.from('rpc')
			.update({
				url: encodedProviderUri,
				url_fallback_1: encodedProviderUriFbp1,
				url_fallback_2: encodedProviderUriFbp2,
				is_enabled: true,
			})
			.eq('chain_id', chainId)
			.select()

		if (error) throw new Error(error.message)
		if (!data || data.length === 0) throw new Error('🔴 No data returned.')
		if (data.length > 0) {
			for (const rpc of data) {
				console.log(`🟢 RPC (id: ${rpc.id}) updated with chain id: ${chainId}`)
			}
		}
	}
}

main()
	.then()
	.catch((e) => {
		console.error(`🔴`, e)
	})