import { RpcRecord } from '../../types/common-types.ts'
import { getProviders } from './get-providers.ts'
import { initFallbackProvider } from './init-fallback-provider.ts'

type TxParams = {
	rpc: RpcRecord
	txHash: string
}

export const getTransactionInfo = async ({ rpc, txHash }: TxParams) => {
	const providers = getProviders(rpc)
	const fallbackProvider = initFallbackProvider({ providers, chainId: rpc.chain_id })
	const tx = await fallbackProvider.getTransaction(txHash)
	return tx
}

export const getTransactionReceipt = async ({ rpc, txHash }: TxParams) => {
	const providers = getProviders(rpc)
	const fallbackProvider = initFallbackProvider({ providers, chainId: rpc.chain_id })
	const tx = await fallbackProvider.getTransactionReceipt(txHash)
	return tx
}