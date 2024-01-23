import { TransactionReceipt, formatEther } from 'npm:ethers@6.9.1'

export function getFees(tx: TransactionReceipt): number {
	let fees = 0.0
	if (tx) {
		const { gasPrice, gasUsed } = tx
		if (gasPrice && gasUsed) {
			const gasCost = gasPrice * gasUsed
			fees = parseFloat(formatEther(gasCost))
		}
	}
	return fees
}