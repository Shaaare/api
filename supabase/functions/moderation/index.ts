// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This enables autocomplete, go to definition, etc.

import { DetectModerationLabelsCommand, ModerationLabel, RekognitionClient } from 'npm:@aws-sdk/client-rekognition'
import { supabase } from '../utils/database/supabase-client.ts'
console.log('Hello from Functions!')

Deno.serve(async () => {
	// Get value from trigger

	const secondLevelCoefficients: Record<string, boolean> = {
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

	try {
		// get post from db
		const currentPost = {
			id: '1',
			user_id: '0001',
			medial_url: '',
			created_at: new Date(),
			updated_at: new Date(),
		}
		// fetch the image
		const currentMedia = await fetch(currentPost.medial_url)
		const arrayBuffer = await currentMedia.arrayBuffer()
		const imageBytes = new Uint8Array(arrayBuffer)
		console.log({ imageBytes })
		const client = new RekognitionClient({
			region: 'us-east-1',
			credentials: {
				accessKeyId:  Deno.env.get(REKO_ACCESS_KEY_ID) as string,
				secretAccessKey: Deno.env.get(REKO_SECRET_ACCESS_KEY) as string,
			}
		})
		// Create parameters for image moderation detection
		const labelsCommand = new DetectModerationLabelsCommand({
			Image: {
				Bytes: imageBytes,
			},
		})
		// Call Rekognition
		const response = await client.send(labelsCommand)
		if (response['$metadata'].httpStatusCode === 200) {
			console.log(response.ModerationLabels)
			const moderationLabels = response.ModerationLabels as ModerationLabel[]
			console.log(moderationLabels)
			// moderation check
			const moderation = moderationLabels.filter((label) => {
				const secondLevel = label.Name as string
				console.log({ secondLevel })
				const validation: boolean = secondLevelCoefficients[secondLevel]
				console.log({ validation })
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
				await supabase.storage.from('media').remove(['folder/avatar1.png']) // Look for the path
				// throw error
				return new Response(
					`Post ${currentPost.id} of ${currentPost.user_id} do not pass moderation with ${moderation}`,
					{
						status: 403,
						headers: { 'Content-Type': 'application/json' },
					},
				)
			}
		}
	} catch (error) {
		console.error(error)
		return new Response(JSON.stringify({ error: 'Internal Server Error' }), {
			status: 500,
			headers: { 'Content-Type': 'application/json' },
		})
	}
})
