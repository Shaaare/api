export interface IPaymentRequest {
	/** Function binary code */
	functionSignature?: string
	/** Signature */
	sig?: string
	/** User wallet address */
	from?: string
	/** User wallet nonce used to generate transaction */
	nonce?: string | number | bigint
	/** Post id that needs to be paid */
	postId: number
}
