import {
	DetectModerationLabelsCommand,
	ModerationLabel,
	RekognitionClient,
} from 'https://esm.sh/@aws-sdk/client-rekognition@3.490.0'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { Database } from '../utils/database/types/database.types.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'

console.log('Hello from `moderation` Function!')

type PostRecord = Database['public']['Tables']['post']['Row']

interface WebhookPayload {
	type: 'INSERT' | 'UPDATE'
	table: string
	record: PostRecord
	schema: 'public'
	old_record: null | PostRecord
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
	console.log({PAYLOAD: await req.json()})
	const isServiceRole = await verifyServiceRole(req)
	if(!isServiceRole) return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
	try {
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
		// fetch the image
		const currentMedia = await fetch(currentPost.media_url)
		const arrayBuffer = await currentMedia.arrayBuffer()
		const imageBytes = new Uint8Array(arrayBuffer)
		// Init Rekognition Client
		const client = new RekognitionClient({
			region: Deno.env.get('REKO_REGION') || 'us-east-1',
			credentials: {
				accessKeyId: Deno.env.get('REKO_ACCESS_KEY_ID') || '',
				secretAccessKey: Deno.env.get('REKO_SECRET_ACCESS_KEY') || '',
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
		console.log(`Post ${currentPost.id} from user ${currentPost.user_id} gets: %o`, moderationLabels)
		// moderation check
		const moderation = moderationLabels.filter((label) => {
			const parentName = label.ParentName as string
			if (parentName.length > 0) {
				const secondLevel = label.Name as string
				const validation: boolean = secondLevelValidation[secondLevel]
				return !validation
			}
		})
		// if ok send to db
		if (moderation.length === 0) {
			// Update value post
			await supabaseService
				.from('post')
				.update({ rekognition_response: JSON.stringify(moderationLabels) })
				.eq('id', currentPost.id)
				.select()
			console.log(`Post ${currentPost.id} from user ${currentPost.user_id} passed the moderation.`)
			// trigger Note EF
			// await supabaseService.functions.invoke('note', { body: { post: currentPost, bytes: imageBytes } })
		} else {
			// Delete post
			await supabaseService.from('post').delete().eq('id', currentPost.id)
			// Get filename and path
			const filenameRegex = /\/([^/]+\.\w+)(\?|$)/
			const path = `post/${currentPost.id}/photos/`
			const match = currentPost.media_url.match(filenameRegex)
			if (match && match[1]) {
				const filename = match[1]
				// Delete image of storage
				const deleteResponse = await supabaseService.storage.from('global').remove([`${path}${filename}`])
				console.info({ deleteResponse })
			}
			// throw error
			const errorMessage = `Moderation failed for post ${currentPost.id} of user ${currentPost.user_id}, it will be deleted.`
			return ErrorResponse(ErrorCodes.moderation_failed, errorMessage, 403)
		}
		return new Response(JSON.stringify({ moderation: true }), {
			status: 200,
			headers: { 'Content-Type': 'application/json' },
		})
	} catch (error) {
		return ErrorResponse(ErrorCodes.internal_server_error, error, 500)
	}
})
