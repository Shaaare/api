export interface IPaymentRequest {
	/** Function binary code */
	functionSignature?: string
	/** Signature */
	sig?: string
	/** User wallet address */
	from?: string
	/** User wallet nonce used to generate transaction */
	nonce?: string | number | bigint
	/** Prompt id that needs to be paid */
	promptId: number
}
