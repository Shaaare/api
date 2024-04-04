import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { Logger } from '../../utils/error/logger.ts'
import { UserRecord, UserUpdate } from '../../utils/types/common-types.ts'
import { ErrorCodes } from '../../utils/error/codes.error.ts'

export const check24HoursPostRetries = (user: UserRecord): boolean => {
	const now = new Date()
	let is24HoursAgo = false
	if (user.retries_first_time_post) {
		const _24HoursAgo = now.getTime() - (24 * 60 * 60 * 1000)
		is24HoursAgo = new Date(user.retries_first_time_post).getTime() < _24HoursAgo
	}
	return is24HoursAgo
}

export const resetPostRetries = async ({ user, supabase, logger }: { user: UserRecord, supabase: SupabaseClient, logger: Logger }) => {
	const now = new Date()
	const userNewValues: UserUpdate = {
		retries_first_time_post: now.toISOString(),
		retries_posts: 0,
	}
	const updatedUser = await supabase
		.from('user')
		.update(userNewValues)
		.eq('id', user.id)
		.select()
	if (updatedUser && updatedUser.error) logger.error(ErrorCodes.user_update_failed, updatedUser.error)
	if (!updatedUser || !updatedUser.data || updatedUser.data.length === 0) logger.error(ErrorCodes.user_update_failed, `User ${user.id} retries not updated.`)
}

export const updatePostRetries = async ({ user, supabase, logger }: { user: UserRecord, supabase: SupabaseClient, logger: Logger }) => {
	const userNewValues: UserUpdate = {
		retries_posts: user.retries_posts ? user.retries_posts + 1 : 1,
	}

	if (!user.retries_first_time_post) {
		const now = new Date()
		userNewValues.retries_first_time_post = now.toISOString()
	}

	const updatedUser = await supabase
		.from('user')
		.update(userNewValues)
		.eq('id', user.id)
		.select()
	if (updatedUser && updatedUser.error) logger.error(ErrorCodes.user_update_failed, updatedUser.error)
	if (!updatedUser || !updatedUser.data || updatedUser.data.length === 0) logger.error(ErrorCodes.user_update_failed, `User ${user.id} retries not updated.`)
}