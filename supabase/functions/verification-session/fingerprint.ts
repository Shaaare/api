import { Logger } from '../utils/error/logger.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Dob } from './stripe.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

export const createFingerprintFromRecord = async (user: UserRecord, logger: Logger): Promise<string> => {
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
		const fingerprint = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')

		return fingerprint
	} catch (error) {
		logger.error(
			ErrorCodes.internal_server_error,
			`Fail to create fingerprint of user ${user.id} with: ${JSON.stringify(error)}`,
		)
		throw new Error('Fail to create fingerprint.')
	}
}

export const flatenFullname = (fullName: string): string => {
	// remove space
	const withoutSpace = fullName.toLowerCase().replace(/\s/g, '')
	// remove accent
	const withoutAccent = withoutSpace.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
	// remove special character
	const withoutSpecialCharacter = withoutAccent.replace(/[^a-zA-Z0-9]/g, '')
	return withoutSpecialCharacter
}

export const createFingerprint = async (flattenfullname: string, dob: Dob, logger: Logger): Promise<string> => {
	try {
		// concat firstname, lastname, dob
		const clearFingerprint = `${flattenfullname}${dob.day}${dob.month}${dob.year}`.toLowerCase()
		const encoder = new TextEncoder()
		const data = encoder.encode(clearFingerprint)
		// Create the hash sha256
		const hashBuffer = await crypto.subtle.digest('SHA-256', data)

		// Convert the hash to hexadecimal
		const hashArray = Array.from(new Uint8Array(hashBuffer))
		const fingerprint = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')

		return fingerprint
	} catch (error) {
		// logger.error(ErrorCodes.internal_server_error,`Fail to create fingerprint of user ${user.id} with: ${JSON.stringify(error)}`)
		throw new Error('Fail to create fingerprint.')
	}
}

export const isUniqueFingerprint = async (
	fingerprint: string,
	currentUserId: number,
	logger: Logger,
): Promise<{ isUnique: boolean }> => {
	// Try catch
	// logger.info('User %s verify unicity of this fingerprint : %s', currentUserId, fingerprint) // -> KEEP
	// const foundedUsersByFingerprint = await supabaseService.findByFingerprint(fingerprint)
	const kycDbResponse = await supabaseService.from('kyc').select().eq('fingerprint', fingerprint)
	// if (kycDbResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycDbResponse.error) // -> KEEP
	// if (!kycDbResponse.data || kycDbResponse.data.length === 0)
	// 	return logger.fatalError(ErrorCodes.bad_request, `User ${currentUserId} do not start the validation process`)
	const foundedUsersByFingerprint = kycDbResponse.data?.length === 1 ? kycDbResponse.data : []
	// if (foundedUsersByFingerprint) // -> KEEP
	// this.logger
	// 	.tag(KycFingerprintStrategy.name)
	// 	.info('%s user(s) has been found with this fingerprint %s', foundedUsersByFingerprint.length, fingerprint) // -> KEEP

	const isCurrentUserFingerprint = foundedUsersByFingerprint.find((u) => u.user_id === currentUserId)

	if (isCurrentUserFingerprint && foundedUsersByFingerprint.length === 1) {
		// 	logger.info('User %s owns this fingerprint: %s', currentUserId, fingerprint)
		return { isUnique: !!isCurrentUserFingerprint }
	}

	return { isUnique: foundedUsersByFingerprint.length === 0 }
}

export const convertBirthdayToDob = (dateStr: string): Dob => {
	// Split the date string into its components
	const parts = dateStr.split('-')
	// Convert each part to a number and destructure it into the respective variables
	const [year, month, day] = parts.map((part) => parseInt(part, 10))
	// Return the object with the year, month, and day
	return {
		year,
		month,
		day,
	}
}
