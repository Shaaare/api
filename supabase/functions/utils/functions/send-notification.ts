import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../database/types/database.types.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { Logger } from '../error/logger.ts'

const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN')

interface ISendNotificationRequest {
		user_id: number
		message: string
		supabase: SupabaseClient<Database>
		logger: Logger
}

export const sendNotification = async ({ user_id, message, supabase, logger }: ISendNotificationRequest): Promise<void> => {
	if (!user_id) throw new Error('Missing user_id.')
	if (!EXPO_ACCESS_TOKEN || EXPO_ACCESS_TOKEN === '') throw new Error('Missing EXPO_ACCESS_TOKEN.')

	/** Get user push token */
	const { data, error } = await supabase
		.from('user_push_token')
		.select('*')
		.eq('user_id', user_id)
	if (error) throw new Error(error.message)
	if (!data || data.length === 0) throw new Error('User push token not found.')

	/** Each logged in user device send notification */
	data.forEach(({ id, push_token, logged_in }) => {
		if (logged_in && push_token && push_token !== '') {
			fetch('https://exp.host/--/api/v2/push/send', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${EXPO_ACCESS_TOKEN}`,
				},
				body: JSON.stringify({
					to: push_token,
					sound: 'default',
					body: message,
				}),
			})
				.then(async (res) => {
					const data = res ? await res.json() : null
					if (data) logger.info({ notification: data })
					logger.success(`Notification sent to user ${user_id} with token ID: ${id}`)
				})
				.catch((err) => {
					logger.warn(ErrorCodes.notification_failed, `Notification failed to user ${user_id} with token ID: ${id}`)
					logger.error(ErrorCodes.notification_failed, err)
				})
		}
		else if (!push_token || push_token === '') logger.error(ErrorCodes.notification_failed, `Push token not found for user ${user_id}.`)
		else logger.warn(ErrorCodes.notification_failed, `Push token ${push_token} from user ${user_id} not logged in.`)
	})
}