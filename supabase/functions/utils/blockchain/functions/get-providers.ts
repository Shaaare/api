import { decrypt } from '../../functions/aes-256.ts'
import { RpcRecord } from '../../types/common-types.ts'

const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits

export const getProviders = (rpc: RpcRecord): string[] => {
	const providers: string[] = []
	if (rpc && rpc.url) {
		const url = decrypt({ data: rpc.url, AES_KEY, AES_AAD })
		providers.push(url)
	}
	if (rpc && rpc.url_fallback_1) {
		const url_fallback_1 = decrypt({ data: rpc.url_fallback_1, AES_KEY, AES_AAD })
		providers.push(url_fallback_1)
	}
	if (rpc && rpc.url_fallback_2) {
		const url_fallback_2 = decrypt({ data: rpc.url_fallback_2, AES_KEY, AES_AAD })
		providers.push(url_fallback_2)
	}
	return providers
}

export const getGasStationUrl = (rpc: RpcRecord): string | undefined => {
	let url: string | undefined
	if (rpc && rpc.gas_station_url) {
		url = decrypt({ data: rpc.gas_station_url, AES_KEY, AES_AAD })
	}
	return url
}