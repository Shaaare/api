import { initFallbackProvider } from './init-fallback-provider.ts'

export const getTransactionInfo = async (txHash: string) => {
	const provider = initFallbackProvider()
	const tx = await provider.getTransaction(txHash)
	return tx
}

export const getTransactionReceipt = async (txHash: string) => {
	const provider = initFallbackProvider()
	const tx = await provider.getTransactionReceipt(txHash)
	return tx
}