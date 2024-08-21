import { formatUnits } from 'npm:ethers@6.12.1'

export const bigintToFloat = (value: bigint, decimals: bigint): number => {
	return parseFloat(formatUnits(value, decimals))
}