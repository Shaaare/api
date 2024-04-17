import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { Logger } from '../error/logger.ts'
import { getBase64Path, getUint8Path } from './image-path.ts'
import { ErrorCodes } from '../error/codes.error.ts'

type DeleteImageParams = {
  path: string
  supabase: SupabaseClient
  logger: Logger
}

export const deleteImage = async ({ path, supabase, logger }: DeleteImageParams) => {
	let isDeleted = false

	/** Delete base64 file */
	const base64Path = getBase64Path(path)
	if (base64Path) {
		const { data, error } = await supabase.storage.from('images').remove([base64Path])
		if (error) logger.error(ErrorCodes.storage_error, error)
		else if (data) logger.info(`Image ${path} has deleted.`)
	}

	/** Delete uint8Array file */
	const uint8ArrayPath = getUint8Path(path)
	if (uint8ArrayPath) {
		const { data, error } = await supabase.storage.from('images').remove([uint8ArrayPath])
		if (error) logger.error(ErrorCodes.storage_error, error)
		else if (data) logger.info(`Image ${path} has deleted.`)
	}

	/** Delete original file */
	const { data, error } = await supabase.storage.from('images').remove([path])
	if (error) logger.error(ErrorCodes.storage_error, error)
	else if (data) {
		logger.success(`Media ${data[0].name} of ${data[0].owner} has been deleted.`)
		isDeleted = true
	}

	return isDeleted
}