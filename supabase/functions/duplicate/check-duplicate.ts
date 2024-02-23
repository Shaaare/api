import { Logger } from '../utils/error/logger.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { imageStorageToBase64String } from '../utils/functions/image-storage-to-base-64-string.ts'

const LAMBDA_FUNCTION_URL = Deno.env.get('LAMBDA_FUNCTION_URL') || ''
const DUPLCATE_THRESHOLD = Deno.env.get('DUPLCATE_THRESHOLD') || '0.85'

interface LambdaResponse {
	statusCode: number
	headers: {
		[header: string]: string
	}
	body: string
}

interface checkIsDuplicateResponse {
	isUnique: boolean
	vectorsId: number[]
}

export const checkIsDuplicate = async (
	path: string,
	logger: Logger,
	postId?: number | null,
	userId?: number | null,
): Promise<checkIsDuplicateResponse> => {
	const vectorsId = []
	const isUnique = false

	// Handle vectors creation
	try {
		const base64 = await imageStorageToBase64String(path, logger)
		logger.debug({ base64 })
		if (!base64) throw new Error(`No base64 found from ${path}`)

		// Call lambda function to get the vector
		const lambdaReadableResponse = await fetch(LAMBDA_FUNCTION_URL, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				body: base64,
			}),
		})
		const lambdaResponse: LambdaResponse = await lambdaReadableResponse.json()

		// Insert the vector in the database
		const vectorsArray: number[][] = JSON.parse(lambdaResponse.body)
		for (let i = 0; i < vectorsArray.length; i++) {
			const vector = vectorsArray[i].toString()

			const insertResponse = await supabaseService
				.from('media_vector')
				.insert({
					vector,
					post_id: postId,
					user_id: userId,
				})
				.select()

			/** Error response */
			const { data, error } = insertResponse
			if (error) {
				logger.fatalError(ErrorCodes.db_insert_failed, insertResponse.error.message)
				return { isUnique, vectorsId }
			}
			logger.debug(`vector inserted in database with id ${data[0].id}`)
			vectorsId.push(data[0].id)
		}
	} catch (error) {
		logger.error(ErrorCodes.internal_server_error, `Error inserting vector in database: ${error}`)
		// Clean the already push if there is an error
		if (vectorsId.length > 0) {
			const deleteResponse = await supabaseService.from('media_vector').delete().in('id', vectorsId).select()

			if (deleteResponse.error) logger.fatalError(ErrorCodes.db_delete_failed, deleteResponse.error.message)
			logger.debug(`Vectors deleted from database with ids ${vectorsId}`)
			logger.debug(deleteResponse)
		}
		return { isUnique, vectorsId }
	}

	if (postId) {
		const postDuplicateCount = await supabaseService.rpc('get_post_duplicate_count', {
			p_post_id: postId,
			p_threshold: parseFloat(DUPLCATE_THRESHOLD),
		})
		logger.info(`Media of post ${postId} have ${postDuplicateCount} duplicate vecotrs.`)
		return { isUnique: postDuplicateCount.data === 0, vectorsId }
	}
	if (userId) {
		const userDuplicateCount = await supabaseService.rpc('get_user_duplicate_count', {
			p_user_id: userId,
			p_threshold: parseFloat(DUPLCATE_THRESHOLD),
		})
		logger.info(`Media of user ${userId} have ${userDuplicateCount} duplicate vecotrs`)
		return { isUnique: userDuplicateCount.data === 0, vectorsId }
	}
	return { isUnique, vectorsId }
}
