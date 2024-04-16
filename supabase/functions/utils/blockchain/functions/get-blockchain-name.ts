const blockchains: string[] = []

blockchains[1] = 'ethereum' // Ethereum mainnet
blockchains[5] = 'ethereum' // Ethereum Goerli testnet
blockchains[11155111] = 'ethereum' // Ethereum Sepolia testnet
blockchains[137] = 'polygon' // Polygon mainnet
blockchains[80001] = 'polygon' // Polygon Mumbai testnet
blockchains[80002] = 'polygon' // Polygon Amoy testnet

type BlockchainName = 'ethereum' | 'polygon'

export const getBlockchainName = (chain_id: number): BlockchainName => {
	return blockchains[chain_id] as BlockchainName
}