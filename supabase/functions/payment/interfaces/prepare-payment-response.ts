import { TypedDataDomain, TypedDataField } from 'npm:ethers@6.12.1'

export interface IPreparePaymentResponse {
	from: string
	nonce: number
	functionSignature: string
	domain: TypedDataDomain
	types: Record<string, TypedDataField[]>
	value: Record<string, unknown>
}