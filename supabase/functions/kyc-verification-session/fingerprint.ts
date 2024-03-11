import { Logger } from '../utils/error/logger.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Dob } from './stripe.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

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

export const flatenFullname = (fullName: string): string => {
	// remove space
	const withoutSpace = fullName.toLowerCase().replace(/\s/g, '')
	// remove accent
	const withoutAccent = withoutSpace.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
	// remove special character
	return withoutAccent.replace(/[^a-zA-Z0-9]/g, '')
}

export const genFingerprint = async (fullName: string, dob: Dob): Promise<string> => {
	try {
		// concat firstname, lastname, dob
		const flattenfullname = flatenFullname(fullName)
		const clearFingerprint = `${flattenfullname}${dob.day}${dob.month}${dob.year}`.toLowerCase()
		const encoder = new TextEncoder()
		const data = encoder.encode(clearFingerprint)
		// Create the hash sha256
		const hashBuffer = await crypto.subtle.digest('SHA-256', data)

		// Convert the hash to hexadecimal
		const hashArray = Array.from(new Uint8Array(hashBuffer))
		return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
	} catch (error) {
		throw new Error('Fail to create fingerprint.', error)
	}
}

export const genFingerprintFromRecord = async (user: UserRecord, logger: Logger): Promise<string> => {
	try {
		const { full_name, birthdate } = user
		if (!full_name) throw new Error('User has no fullname.')
		if(!birthdate) throw new Error('User has no birthdate.')
		const dob = convertBirthdayToDob(birthdate)
		return genFingerprint(full_name, dob)		
	} catch (e) {
		logger.debug(e)
		throw new Error(`Fail to create fingerprint of user ${user.id}.`)
	}
}

export const isUniqueFingerprint = async (
	fingerprint: string,
	currentUserId: number,
	logger: Logger,
): Promise<{ isUnique: boolean }> => {
	const fingerprintDbResponse = await supabaseService.from('kyc').select().eq('fingerprint', fingerprint)
	if (!fingerprintDbResponse || fingerprintDbResponse.data.length === 0) logger.error(ErrorCodes.db_select_failed, `User ${currentUserId} has no fingerprint in database.`)
	if (fingerprintDbResponse.error) logger.error(ErrorCodes.db_select_failed, fingerprintDbResponse.error)

	if(fingerprintDbResponse.data && fingerprintDbResponse.data?.length > 0) {
		const isCurrentUserFingerprint = fingerprintDbResponse.data.find((u) => u.user_id === currentUserId)

		if (isCurrentUserFingerprint) {
			logger.debug(`User ${currentUserId} owns this fingerprint: ${fingerprint}`)
			return { isUnique: !!isCurrentUserFingerprint }
		}
		return { isUnique: fingerprintDbResponse.data.length === 0 }
	}
	return { isUnique: true}
}
