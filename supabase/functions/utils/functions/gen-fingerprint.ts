import Stripe from 'npm:stripe@14.19.0'

type GenFingerprintParams = {
  first_name: string
  last_name: string
  dob: Stripe.Identity.VerificationSession.VerifiedOutputs.Dob
}

const flatenFullname = (fullName: string): string => {
	// remove space
	const withoutSpace = fullName.toLowerCase().replace(/\s/g, '')
	// remove accent
	const withoutAccent = withoutSpace.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
	// remove special character
	return withoutAccent.replace(/[^a-zA-Z0-9]/g, '')
}

export const genFingerprint = async ({ first_name, last_name, dob }: GenFingerprintParams): Promise<string> => {
	try {
		/** concat firstname, lastname, dob */
		const flattenfullname = flatenFullname(`${first_name}${last_name}`)
		const clearFingerprint = `${flattenfullname}${dob.year}${dob.month}${dob.day}`.toLowerCase()

		const encoder = new TextEncoder()
		const data = encoder.encode(clearFingerprint)

		/** Create the hash sha256 */
		const hashBuffer = await crypto.subtle.digest('SHA-256', data)

		/** Return hash (hexadecimal string) */
		const hashArray = Array.from(new Uint8Array(hashBuffer))
		return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
	} catch (error) {
		throw new Error('Fail to create fingerprint.', error)
	}
}