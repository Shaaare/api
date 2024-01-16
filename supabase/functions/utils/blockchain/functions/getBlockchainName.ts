const blockchains: string[] = []

blockchains[1] = 'ethereum' // Ethereum mainnet
blockchains[5] = 'ethereum' // Ethereum Goerli testnet
blockchains[137] = 'polygon' // Polygon mainnet
blockchains[80001] = 'polygon' // Polygon Mumbai testnet

type BlockchainName = 'ethereum' | 'polygon'

export const getBlockchainName = (chain_id: number): BlockchainName => {
	return blockchains[chain_id] as BlockchainName
}