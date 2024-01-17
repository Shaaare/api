import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.2'
import { Database } from '../database/types/database.types.ts'

const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN')

interface ISendNotificationRequest {
  record: {
		user_id: number;
		body: string;
	};
}

export const sendNotification = async ({ record }: ISendNotificationRequest, supabase: SupabaseClient<Database>): Promise<string> => {
	const { user_id, body } = record
	if (!user_id) throw new Error('Missing user_id.')
	if (!EXPO_ACCESS_TOKEN || EXPO_ACCESS_TOKEN === '') throw new Error('Missing EXPO_ACCESS_TOKEN.')

	/** Get user push token */
	const { data, error } = await supabase
		.from('user_push_token')
		.select('push_token')
		.eq('user_id', user_id)
		.single()

	if (error) throw new Error(error.message)
	if (!data || !data.push_token) throw new Error('User push token not found.')

	/** Send notification */
	const res = await fetch('https://exp.host/--/api/v2/push/send', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${EXPO_ACCESS_TOKEN}`,
		},
		body: JSON.stringify({
			to: data?.push_token,
			sound: 'default',
			body,
		}),
	}).then((res) => res.json())

	return JSON.stringify(res)
}