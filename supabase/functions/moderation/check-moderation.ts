import { imageSize } from 'npm:image-size@1.1.1'
import {
	DetectModerationLabelsCommand,
	ModerationLabel,
	RekognitionClient,
} from 'https://esm.sh/@aws-sdk/client-rekognition@3.525.0'
import { imageUrlToUint8Array } from '../utils/functions/image-url-to-uint8Array.ts'
import { getSignedUrl } from '../utils/functions/getSignedUrl.ts'
import { Logger } from '../utils/error/logger.ts'
import { thirdLevelValidation } from './moderation-types.ts'
import { secondLevelValidation } from './moderation-types.ts'


const AWS_REGION = Deno.env.get('AWS_REGION') || 'us-east-1'
const AWS_ACCESS_KEY_ID = Deno.env.get('AWS_ACCESS_KEY_ID') || ''
const AWS_SECRET_ACCESS_KEY = Deno.env.get('AWS_SECRET_ACCESS_KEY') || ''
const IMAGE_RESIZE_HEIGHT_MAX = parseInt(Deno.env.get('IMAGE_RESIZE_HEIGHT_MAX') || '1496')

const checkModerationLabels = (moderationLabels: ModerationLabel[]): boolean => {
	// First, filter labels to only those with TaxonomyLevel 3.
	const thirdLevelLabels = moderationLabels.filter((label) => label.TaxonomyLevel === 3)
	// Check each TaxonomyLevel 3 label.
	const thirdLevelChecks =
		thirdLevelLabels.length > 0 ? thirdLevelLabels.every((label) => thirdLevelValidation[label.Name as string]) : true
	// If all third level checks are true or there are no third level checks, proceed to check second level.
	if (thirdLevelChecks || thirdLevelLabels.length === 0) {
		const secondLevelLabels = moderationLabels.filter((label) => label.TaxonomyLevel === 2)
		const secondLevelChecks = secondLevelLabels.every((label) => secondLevelValidation[label.Name as string])
		// Return the result of the second level checks.
		return secondLevelChecks
	}
	// If there's any false in third level checks, return false.
	return false
}

export interface ModerationResponse {
	isValid: boolean
	labels: ModerationLabel[]
}

export const checkModeration = async (path: string, logger: Logger): Promise<ModerationResponse> => {
	// Get the signed url of the image through a storage method
	// And use transform to reduce his size
	const signedUrl = await getSignedUrl(path, IMAGE_RESIZE_HEIGHT_MAX)
	if (!signedUrl) throw new Error(`No signedUrl from ${path}`)

	// Image byte code
	const imageBytes = await imageUrlToUint8Array(signedUrl)

	// Check image size
	const img = imageSize(imageBytes)
	if (!img.height) throw new Error(`Image ${signedUrl} height is too big.`)
	if (img.height && img.height > IMAGE_RESIZE_HEIGHT_MAX) throw new Error(`Image resizing as failed from ${signedUrl}`)

	// Init Rekognition Client
	const client = new RekognitionClient({
		region: AWS_REGION,
		region: AWS_REGION,
		credentials: {
			accessKeyId: AWS_ACCESS_KEY_ID,
			secretAccessKey: AWS_SECRET_ACCESS_KEY,
			accessKeyId: AWS_ACCESS_KEY_ID,
			secretAccessKey: AWS_SECRET_ACCESS_KEY,
		},
	})
	if (!client) throw new Error(`RekognitionClient not initialized from ${path}`)

	// Create parameters for image moderation detection
	const labelsCommand = new DetectModerationLabelsCommand({
		Image: {
			Bytes: imageBytes,
		},
	})
	if (!labelsCommand) throw new Error(`DetectModerationLabelsCommand not initialized from ${path}`)

	// Call Rekognition
	const response = await client.send(labelsCommand)
	const moderationLabels = response?.ModerationLabels ? response.ModerationLabels : []
	// moderation check
	const isValid = checkModerationLabels(moderationLabels)
	logger.debug({
		rekognition_response: {
			path,
			response,
			isValid,
		},
	})
	return { isValid, labels: moderationLabels }
}

