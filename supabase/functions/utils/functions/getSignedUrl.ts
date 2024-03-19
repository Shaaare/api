import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'

const STORAGE_SIGNED_URL_DURATION = parseInt(Deno.env.get('STORAGE_SIGNER_URL_DURATION') || '180')

/**
 * @param {number} duration - Duration in seconds. Default is STORAGE_SIGNED_URL_DURATION || 180.
 */
export const getSignedUrl = async ({
	path,
	height,
	duration = STORAGE_SIGNED_URL_DURATION,
	supabase,
}: { path: string, height: number, duration?: number, supabase: SupabaseClient }) => {
	let publicUrl: string | undefined
  
	const { data, error } = await supabase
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