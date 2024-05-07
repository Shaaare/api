export async function verifySignature(
	body: string,
	signature: string,
	signingKey: string,
): Promise<boolean> {
	const encoder = new TextEncoder()
	const keyData = encoder.encode(signingKey)
	const bodyData = encoder.encode(body)

	/** Generate CryptoKey */
	const cryptoKey = await crypto.subtle.importKey(
		'raw',
		keyData,
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign'],
	)

	/** Generate HMAC signature */
	const buffer = await crypto.subtle.sign('HMAC', cryptoKey, bodyData)

	/** Convert buffer to hex string */
	const digest = Array.from(new Uint8Array(buffer))
		.map(b => b.toString(16).padStart(2, '0'))
		.join('')

	// const hmac = createHmac('sha256', signingKey) // Create a HMAC SHA256 hash using the signing key
	// hmac.update(body, 'utf8') // Update the token hash with the request body using utf8
	// const digest = hmac.digest('hex')
	return signature === digest
}