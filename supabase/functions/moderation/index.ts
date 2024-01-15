import {
	DetectModerationLabelsCommand,
	ModerationLabel,
	RekognitionClient,
} from 'npm:@aws-sdk/client-rekognition@^3.490.0'
import { supabase } from '../utils/database/supabase-client.ts'
import { Database } from '../utils/database/types/database.types.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'

console.log('Hello from `moderation` Function!')

type PostInsertRecord = Database['public']['Tables']['post']['Row']

interface WebhookPayload {
	type: 'INSERT' | 'UPDATE'
	table: string
	record: PostInsertRecord
	schema: 'public'
	old_record: null | PostInsertRecord
}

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
Deno.serve(async (req) => {
	// Get value from webhook
	const payload: WebhookPayload = await req.json()
	// get record
	const currentPost = payload.record
	// Verify if the post has an updated media
	if (payload.type === 'UPDATE' && currentPost.media_url === null)
		return new Response(JSON.stringify('ok'), {
			status: 200,
			headers: { 'Content-Type': 'application/json' },
		})

	try {
		// fetch the image
		const currentMedia = await fetch(currentPost.media_url)
		const arrayBuffer = await currentMedia.arrayBuffer()
		const imageBytes = new Uint8Array(arrayBuffer)
		// Init Rekognition Client
		const client = new RekognitionClient({
			region: 'us-east-1',
			credentials: {
				accessKeyId: Deno.env.get('REKO_ACCESS_KEY_ID') as string,
				secretAccessKey: Deno.env.get('REKO_SECRET_ACCESS_KEY') as string,
			},
		})
		// Create parameters for image moderation detection
		const labelsCommand = new DetectModerationLabelsCommand({
			Image: {
				Bytes: imageBytes,
			},
		})
		// Call Rekognition
		const response = await client.send(labelsCommand)
		const moderationLabels = response.ModerationLabels as ModerationLabel[]
		console.log(`Post ${currentPost.id} from ${currentPost.user_id} get: %o`, moderationLabels)
		// moderation check
		const moderation = moderationLabels.filter((label) => {
			const secondLevel = label.Name as string
			const validation: boolean = secondLevelValidation[secondLevel]
			return !validation
		})
		// if ok send to db
		if (moderation.length === 0) {
			// Update value post
			await supabase
				.from('posts')
				.update({ rekognition_response: JSON.stringify(moderationLabels) })
				.eq('id', currentPost.id)
			// trigger Note EF
			// await supabase.functions.invoke('note', { body: { post: currentPost, bytes: imageBytes } })
		} else {
			// Delete post
			await supabase.from('posts').delete().eq('id', currentPost.id)
			// Delete image of storage
			// await supabase.storage.from('media').remove(['folder/avatar1.png']) // Look for the path
			// throw error
			const errorMessage = `Post ${currentPost.id} of ${currentPost.user_id} do not pass moderation with ${moderation}`
			console.error(errorMessage)
			return ErrorResponse('403', errorMessage)
		}
		return new Response(JSON.stringify({ moderation: true }), {
			status: 200,
			headers: { 'Content-Type': 'application/json' },
		})
	} catch (error) {
		console.error(error)
		return ErrorResponse('500', error)
	}
})
