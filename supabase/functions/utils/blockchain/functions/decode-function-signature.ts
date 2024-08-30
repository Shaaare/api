import { ethers } from 'npm:ethers@6.12.1'
import ERC20Artifact from '../artifacts/XKOPolygon.sol/XKOPolygon.json' with { type: 'json' }

export const decodeFunctionSignature = (functionSignature: string): { to: string | undefined; amount: bigint | undefined } => {
	let to: string | undefined
	let amount: bigint | undefined

	const abiInterface = new ethers.Interface(ERC20Artifact.abi)
	const data = abiInterface.parseTransaction({ data: functionSignature })
	if (!data || data.name !== 'transfer') throw new Error('Invalid function signature.')

	if (data && data.args && data.args.length > 0) {
		for (let index = 0; index < data.args.length; index++) {
			const arg = data.args[index]
			if (index === 0 && arg) to = arg
			if (index === 1 && arg) amount = BigInt(arg)
		}
	}

	return { to, amount }
}