import { TypedDataDomain, TypedDataField } from 'npm:ethers@6.12.1'

export interface IPrepareDonateResponse {
	from: string
	nonce: number
	functionSignature: string
	domain: TypedDataDomain
	types: Record<string, TypedDataField[]>
	value: Record<string, unknown>
}