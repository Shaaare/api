import { imageSize } from 'npm:image-size@1.1.1'
import {
	DetectModerationLabelsCommand,
	DetectModerationLabelsCommandOutput,
	ModerationLabel,
	RekognitionClient,
} from 'https://esm.sh/@aws-sdk/client-rekognition@3.507.0'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { imageUrlToUint8Array } from '../utils/functions/image-url-to-uint8Array.ts'

const REKO_REGION = Deno.env.get('REKO_REGION') || 'us-east-1'
const REKO_ACCESS_KEY_ID = Deno.env.get('REKO_ACCESS_KEY_ID') || ''
const REKO_SECRET_ACCESS_KEY = Deno.env.get('REKO_SECRET_ACCESS_KEY') || ''

const secondLevelValidation: Record<string, boolean> = {
	Nudity: false,
	'Graphic Male Nudity': false,
	'Graphic Female Nudity': false,
	'Sexual Activity': false,
	'Illustrated Explicit Nudity': false,
	'Adult Toys': false,
	'Female Swimwear Or Underwear': true,
	'Male Swimwear Or Underwear': true,
	'Partial Nudity': true,
	'Barechested Male': true,
	'Revealing Clothes': true,
	'Sexual Situations': false,
	'Graphic Violence Or Gore': false,
	'Physical Violence': false,
	'Weapon Violence': false,
	Weapons: false,
	'Self Injury': false,
	'Emaciated Bodies': false,
	Corpses: false,
	Hanging: false,
	'Air Crash': false,
	'Explosions And Blasts': false,
	'Middle Finger': true,
	'Drug Products': false,
	'Drug Use': false,
	Pills: true,
	'Drug Paraphernalia': false,
	'Tobacco Products': true,
	Smoking: true,
	Drinking: true,
	'Alcoholic Beverages': true,
	Gambling: true,
	'Nazi Party': false,
	'White Supremacy': false,
	Extremist: false,
}

export interface ModerationResponse {
	isValid: boolean
	labels: ModerationLabel[]
}

export const checkModeration = async (path: string): Promise<ModerationResponse> => {
	// Get the signed url of the image through a storage method
	// And use transform to reduce his size
	const { data, error } = await supabaseService.storage.from('global').createSignedUrl(path, 300, {
		transform: { height: 1496 },
	})
	if (error) throw error
	const { signedUrl } = data
	if (!signedUrl) throw new Error(`No signedUrl from ${path}`)
	if (signedUrl) console.log(signedUrl)
	
	// Image byte code
	const imageBytes = await imageUrlToUint8Array(signedUrl)

	// Check image size
	const img = imageSize(imageBytes)
	if (!img.height) throw new Error(`Image ${data?.signedUrl} height is too big.`)
	if (img.height && img.height > 1496) throw new Error(`Image resizing as failed from ${data?.signedUrl}`)

	// Init Rekognition Client
	const client = new RekognitionClient({
		region: REKO_REGION,
		credentials: {
			accessKeyId: REKO_ACCESS_KEY_ID,
			secretAccessKey: REKO_SECRET_ACCESS_KEY,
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
	let response: DetectModerationLabelsCommandOutput | undefined
	try {
		response = await client.send(labelsCommand)
	} catch (e) {
		console.error(e)
		throw new Error(`RekognitionClient as failed with ${path}`)
	}
	const moderationLabels = response?.ModerationLabels ? response.ModerationLabels : []
	console.info(`Rekognition response from ${path}:`, response)

	// moderation check
	const moderation = moderationLabels.filter((label) => {
		const parentName = label.ParentName as string
		if (parentName.length > 0) {
			const secondLevel = label.Name as string
			const validation: boolean = secondLevelValidation[secondLevel]
			return !validation
		}
	})
	return { isValid: moderation.length === 0, labels: moderationLabels }
}
