import { createHmac } from 'https://deno.land/std@0.166.0/node/crypto.ts'

export function isValidSignatureForStringBody(
	body: string,
	signature: string,
	signingKey: string
): boolean {
	const hmac = createHmac('sha256', signingKey) // Create a HMAC SHA256 hash using the signing key
	hmac.update(body, 'utf8') // Update the token hash with the request body using utf8
	const digest = hmac.digest('hex')
	return signature === digest
}