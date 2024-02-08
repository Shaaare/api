import { supabaseService } from '../database/supabase-client.ts'

/**
 * @param {number} duration - Duration in seconds. Default is 60 seconds.
 */
export const getSignedUrl = async (path: string, height: number, duration = 60) => {
	let publicUrl: string | undefined
  
	const { data, error } = await supabaseService
		.storage
		.from('global')
		.createSignedUrl(path, duration, {
			transform: {
				height,
			}
		})

	if (error) console.error(error)
	if (data) publicUrl = data.signedUrl

	return publicUrl
}