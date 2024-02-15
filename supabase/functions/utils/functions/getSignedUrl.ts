import { supabaseService } from '../database/supabase-client.ts'

const STORAGE_SIGNED_URL_DURATION = parseInt(Deno.env.get('STORAGE_SIGNER_URL_DURATION') || '180')

/**
 * @param {number} duration - Duration in seconds. Default is STORAGE_SIGNED_URL_DURATION || 180.
 */
export const getSignedUrl = async (path: string, height: number, duration = STORAGE_SIGNED_URL_DURATION) => {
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