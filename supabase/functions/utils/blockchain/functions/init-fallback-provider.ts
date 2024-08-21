import { JsonRpcProvider, FallbackProvider } from 'npm:ethers@6.12.1'
import { FallbackProviderConfig } from 'npm:ethers@6.12.1/lib.commonjs/providers/provider-fallback'

type InitFallbackProviderParams = {
	providers: string[]
	chainId: number | bigint
}

export const initFallbackProvider = ({ providers, chainId }: InitFallbackProviderParams) => {
	if (!providers || providers.length === 0) throw new Error('Missing provider uri list.')

	const configs = providers.map((provider, index) => {
		const config: FallbackProviderConfig = {
			provider: new JsonRpcProvider(provider),
			priority: index + 1,
			stallTimeout: 60,
		}
		return config
	})
	return new FallbackProvider(configs, chainId, { quorum: 1 } )
}
