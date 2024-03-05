import { Logger } from '../utils/error/logger.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'

export const createFingerprint = async (user: UserRecord, logger: Logger): Promise<string> => {
	try {
		const { full_name, birthdate } = user
		const flatFullname = flatenFullname(full_name as string)

		// concat firstname, lastname, dob
		const clearFingerprint = `${flatFullname}${birthdate}`.toLowerCase()
		const encoder = new TextEncoder()
		const data = encoder.encode(clearFingerprint)
		// Create the hash sha256
		const hashBuffer = await crypto.subtle.digest('SHA-256', data)

		// Convert the hash to hexadecimal
		const hashArray = Array.from(new Uint8Array(hashBuffer))
		const fingerprint = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')  
		
		return fingerprint
	} catch (error) {
		logger.error(ErrorCodes.internal_server_error,`Fail to create fingerprint of user ${user.id} with: ${JSON.stringify(error)}`)
		throw new Error('Fail to create fingerprint.')
	}
}

const flatenFullname = (fullName: string): string => {
	// remove space
	const withoutSpace = fullName.toLowerCase().replace(/\s/g, '')
	// remove accent
	const withoutAccent = withoutSpace.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
	// remove special character
	const withoutSpecialCharacter = withoutAccent.replace(/[^a-zA-Z0-9]/g, '')
	return withoutSpecialCharacter
}