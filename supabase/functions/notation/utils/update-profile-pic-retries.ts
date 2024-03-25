import { UserRecord, UserUpdate } from '../../utils/types/common-types.ts'

const check24HoursAgo = (user: UserRecord, date: Date): boolean => {
	let is24HoursAgo = false
	if (user.retries_first_time_profile_pic) {
		const _24HoursAgo = date.getTime() - (24 * 60 * 60 * 1000)
		is24HoursAgo = new Date(user.retries_first_time_profile_pic).getTime() < _24HoursAgo
	}
	return is24HoursAgo
}

export const updateProfilePicRetries = ({ user }: { user: UserRecord }): UserUpdate => {
	const values: UserUpdate = {}
	const now = new Date()
	const is24HoursAgo = check24HoursAgo(user, now)
	if (!user.retries_first_time_profile_pic || user.retries_first_time_profile_pic === '' || is24HoursAgo) {
		values.retries_first_time_profile_pic = now.toISOString()
		values.retries_profile_pic = 1
	} else {
		values.retries_profile_pic = user.retries_profile_pic ? user.retries_profile_pic + 1 : 1
	}
	return values
}