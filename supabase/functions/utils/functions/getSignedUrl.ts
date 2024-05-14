import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { TransformOptions } from 'npm:@supabase/storage-js@2.5.5'
import { Logger } from '../error/logger.ts'
import { ErrorCodes } from '../error/codes.error.ts'

const STORAGE_SIGNED_URL_DURATION = parseInt(Deno.env.get('STORAGE_SIGNER_URL_DURATION') || '180')

/**
 * @param {number} duration - Duration in seconds. Default is STORAGE_SIGNED_URL_DURATION || 180.
 */
export const getSignedUrl = async ({
	path,
	height,
	duration = STORAGE_SIGNED_URL_DURATION,
	supabase,
	logger,
}: { path: string, height?: number, duration?: number, supabase: SupabaseClient, logger: Logger }) => {
	let publicUrl: string | undefined

	/** Resize option */
	let transform: TransformOptions | undefined
	if (height) transform = { height }

	/** Get signed URL */
	const { data, error } = await supabase
		.storage
		.from('global')
		.createSignedUrl(path, duration, {
			transform,
		})

	if (error) logger.error(ErrorCodes.storage_error, error)
	if (data) publicUrl = data.signedUrl

	return publicUrl
}