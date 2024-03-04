import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { KycRecord, UserRecord } from '../utils/types/common-types.ts'

export const verifyFingerprint = async (logger: Logger, user: UserRecord, kyc?: KycRecord) => {
	/** Check fingerprint unicity of current user */
	/** Only if user do not have fingerprint */
	if (!kyc?.fingerprint) {
		const { full_name, birthdate, id: userId } = user
		const flatFullname = flatenFullname(full_name as string)
		const currentFingerprint = createFingerprint(flatFullname, birthdate as string)
		const foundedSimilarFingerprint = await supabaseService.from('kyc').select().eq('fingerprint', currentFingerprint)
		if (!foundedSimilarFingerprint) return logger.fatalError(ErrorCodes.db_select_failed, 'MSG_USER_NOT_FOUND')
		if (foundedSimilarFingerprint.error) return logger.fatalError(ErrorCodes.db_select_failed, foundedSimilarFingerprint.error)
		if (foundedSimilarFingerprint && foundedSimilarFingerprint.data.length > 0) {
			logger.fatalError(ErrorCodes.bad_request,`User ${userId} attempt to create a session with same data as user ${foundedSimilarFingerprint.data[0].id}`)
			// throw new ForbiddenRequestError('user appears to be a duplicate')
		}
	}
}


const createFingerprint = async (flattenfullname: string, birthdate: string): Promise<string> => {
	// concat firstname, lastname, dob
	const clearFingerprint = `${flattenfullname}${birthdate}`.toLowerCase()
	const encoder = new TextEncoder()
	const data = encoder.encode(clearFingerprint)
	// Create the hash sha256
	const hashBuffer = await crypto.subtle.digest('SHA-256', data)

	// Convert the hash to hexadecimal
	const hashArray = Array.from(new Uint8Array(hashBuffer))
	const fingerprint = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')  
	return fingerprint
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