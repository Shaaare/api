import { JsonRpcProvider } from 'npm:ethers@6.9.1'

const BLOCKCHAIN_MATIC_PROVIDER_URI = Deno.env.get('BLOCKCHAIN_MATIC_PROVIDER_URI') || ''

export const getTreansactionInfo = async (txHash: string) => {
	const provider = new JsonRpcProvider(BLOCKCHAIN_MATIC_PROVIDER_URI)
	const tx = await provider.getTransactionReceipt(txHash)
	return tx
}