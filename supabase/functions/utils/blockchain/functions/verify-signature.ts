import { ethers, verifyTypedData } from 'npm:ethers@6.12.1'
import { Token } from '../contracts/token.ts'

export const verifySignature = ({
	contractAddress,
	tokenName,
	chainId,
	functionSignature,
	from,
	nonce,
	signature,
}: { contractAddress: string, tokenName: string; chainId: bigint, functionSignature: string, from: string, nonce: bigint, signature: string }) => {

	const domain: ethers.TypedDataDomain = {
		name: tokenName,
		version: Token.EIP712_VERSION,
		chainId,
		verifyingContract: contractAddress,
	}

	const MetaTransactionType = [
		{ name: 'nonce', type: 'uint256' },
		{ name: 'from', type: 'address' },
		{ name: 'functionSignature', type: 'bytes' },
	]

	const types: Record<string, ethers.TypedDataField[]> = {
		MetaTransaction: MetaTransactionType,
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const message: Record<string, any> = {
		nonce: nonce.toString(),
		from,
		functionSignature,
	}

	return verifyTypedData(domain, types, message, signature)
}