import { supabaseService } from '../database/supabase-client.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { Logger } from '../error/logger.ts'

export const imageStorageToBase64String = async (imagePath: string, logger: Logger): Promise<string | null> => {
	// Fetch the image from the storage
	const { data, error } = await supabaseService.storage.from('global').download(imagePath)

	if (error) {
		logger.error(ErrorCodes.storage_error, error.message)
		return null
	}

	// Ensure that the response is a Blob
	if (!(data instanceof Blob)) {
		logger.error(ErrorCodes.internal_server_error, `Expected Blob, got: ${typeof data}`)
		return null
	}

	// Convert Blob to Base64
	const reader = new FileReader()
	reader.readAsDataURL(data) // Read the blob as a data URL

	return new Promise((resolve, reject) => {
		reader.onloadend = () => {
			const result = reader.result as string
			const base64Data = result.split(',')[1] // Remove the data URL prefix
			resolve(base64Data) // Only resolve the Base64 string
		}
		reader.onerror = (error) => {
			logger.error(ErrorCodes.internal_server_error, `Error converting blob to Base64:${error}`)
			reject(error)
		}
	})
	
}