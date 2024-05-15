import { JsonRpcProvider, FallbackProvider } from 'npm:ethers@6.12.1'
import { FallbackProviderConfig } from 'npm:ethers@6.12.1/lib.commonjs/providers/provider-fallback'

const BLOCKCHAIN_MATIC_PROVIDER_URI = Deno.env.get('BLOCKCHAIN_MATIC_PROVIDER_URI') || null
const BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1 = Deno.env.get('BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1') || null
const BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2 = Deno.env.get('BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2') || null

export const initFallbackProvider = () => {
	const providers: string[] = []
	if (BLOCKCHAIN_MATIC_PROVIDER_URI && BLOCKCHAIN_MATIC_PROVIDER_URI !== '') providers.push(BLOCKCHAIN_MATIC_PROVIDER_URI)
	if (BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1 && BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1 !== '') providers.push(BLOCKCHAIN_MATIC_PROVIDER_URI_FBP1)
	if (BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2 && BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2 !== '') providers.push(BLOCKCHAIN_MATIC_PROVIDER_URI_FBP2)

	console.log({ providers })

	const configs = providers.map((provider, index) => {
		const config: FallbackProviderConfig = {
			provider: new JsonRpcProvider(provider),
			priority: index + 1,
			stallTimeout: 60,
		}
		return config
	})
	return new FallbackProvider(configs)
}
