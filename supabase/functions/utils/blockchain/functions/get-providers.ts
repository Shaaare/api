import { RpcRecord } from '../../types/common-types.ts'

export const getProviders = (rpc: RpcRecord): string[] => {
	const providers: string[] = []
	if (rpc && rpc.url) providers.push(rpc.url)
	if (rpc && rpc.url_fallback_1) providers.push(rpc.url_fallback_1)
	if (rpc && rpc.url_fallback_2) providers.push(rpc.url_fallback_2)
	return providers
}