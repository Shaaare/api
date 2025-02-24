import { SupabaseClient } from 'npm:@supabase/supabase-js@2.48.1'
import { Logger } from '../error/logger.ts'
import { getBase64Path, getUint8Path } from './image-path.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { retrieveMediaPath } from './retrieve-media-path.ts'
import { getMetadataPath } from './image-path.ts'

type DeleteImageParams = {
  url: string
	type: 'post' | 'user'
  supabase: SupabaseClient
  logger: Logger
}

export const deleteImage = async ({ url, type, supabase, logger }: DeleteImageParams) => {
	let isDeleted = false

	/** File list from image url */
	const fileList: string[] = []
	const path = retrieveMediaPath(url, type)
	const metadataPath = getMetadataPath(path)
	const base64Path = getBase64Path(path)
	const uint8ArrayPath = getUint8Path(path)
	if (path) fileList.push(path)
	if (metadataPath) fileList.push(metadataPath)
	if (base64Path) fileList.push(base64Path)
	if (uint8ArrayPath) fileList.push(uint8ArrayPath)

	/** Delete image files */
	try {
		const { data, error } = await supabase.storage.from('global').remove(fileList)
		if (error) logger.error(ErrorCodes.storage_delete_image_failed, error)
		else if (data && data.length > 0) {
			for(const file of data) {
				logger.info(`File ${file.name} has been deleted.`)
				if (path.includes(file.name)) {
					isDeleted = true
				}
			}
		}
	} catch (e) {
		logger.error(ErrorCodes.storage_delete_image_failed, e)
	}
	return isDeleted
}