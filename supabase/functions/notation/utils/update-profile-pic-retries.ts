import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { UserRecord, UserUpdate } from '../../utils/types/common-types.ts'
import { Logger } from '../../utils/error/logger.ts'
import { ErrorCodes } from '../../utils/error/codes.error.ts'

export const check24HoursProfilePicRetries = (user: UserRecord): boolean => {
	const now = new Date()
	let is24HoursAgo = false
	if (user.retries_first_time_profile_pic) {
		const _24HoursAgo = now.getTime() - (24 * 60 * 60 * 1000)
		is24HoursAgo = new Date(user.retries_first_time_profile_pic).getTime() < _24HoursAgo
	}
	return is24HoursAgo
}

export const resetProfilePicRetries = async ({ user, supabase, logger }: { user: UserRecord, supabase: SupabaseClient, logger: Logger }) => {
	const now = new Date()
	const userNewValues: UserUpdate = {
		retries_first_time_profile_pic: now.toISOString(),
		retries_profile_pic: 0,
	}
	const updatedUser = await supabase
		.from('user')
		.update(userNewValues)
		.eq('id', user.id)
		.select()
	if (updatedUser && updatedUser.error) logger.error(ErrorCodes.user_update_failed, updatedUser.error)
	if (!updatedUser || !updatedUser.data || updatedUser.data.length === 0) logger.error(ErrorCodes.user_update_failed, `User ${user.id} retries not updated.`)
}

export const updateProfilePicRetries = ({ user }: { user: UserRecord }): UserUpdate => {
	const values: UserUpdate = {
		retries_profile_pic: user.retries_profile_pic ? user.retries_profile_pic + 1 : 1,
	}

	if (!user.retries_first_time_profile_pic) {
		const now = new Date()
		values.retries_first_time_profile_pic = now.toISOString()
	}

	return values
}