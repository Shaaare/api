import { JsonRpcProvider } from 'npm:ethers@6.12.1'
import { Logger } from '../../error/logger.ts'
import { ErrorCodes } from '../../error/codes.error.ts'

type CheckFallbacksParams = {
  provider: JsonRpcProvider
  fallbacks: string[]
  logger: Logger
}

export const checkFallbacks = async ({ provider, fallbacks, logger }: CheckFallbacksParams): Promise<boolean> => {
	let isChecked = true
	const network = await provider.getNetwork()
	const chainId = network.chainId
	for (const fallback of fallbacks) {
		if (fallback) {
			try {
				const fallbackProvider = new JsonRpcProvider(fallback)
				const network = await fallbackProvider.getNetwork()
				const fallbackChainId = network.chainId
				logger.debug({ chainId, fallbackChainId })
				if (chainId !== fallbackChainId) {
					isChecked = false
					break
				}
			} catch (e) {
				logger.error(ErrorCodes.blockchain_invalid_rpc, e)
				isChecked = false
				break
			}
		}
	}
	return isChecked
}