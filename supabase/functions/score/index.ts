import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'

console.log('Start `score` EF')

interface ScorePayload {
	table: 'post' | 'user'
	url: string
	id: number
}

const assignRandomScoreAsync = (): Promise<number> => {
	return new Promise((resolve) => {
		const randomDelay = Math.floor(Math.random() * (7000 - 2000)) + 2000 // Entre 2000 et 7000
		const randomScore = Math.floor(Math.random() * 101) // Entre 0 et 100

		setTimeout(() => {
			resolve(randomScore)
		}, randomDelay)
	})
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
	
	// Get payload from request
	const { table, url, id }: ScorePayload = await req.json()
	
	// Check payload
	if (table !== 'post' && table !== 'user') return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid element', 400)

	if (!table || !url || !id)
		return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing parameter, cannot get score.', 400)

	/** Post */
	if (table === 'post') {
		// Post score
		const score = await assignRandomScoreAsync() // Fake calculation
		// Post Update
		const updatedPost = await supabaseService
			.from('post')
			.update({ score })
			.eq('id', id)
			.eq('media_url', url)
			.select()
		if (updatedPost.error) console.error('Upadate of post %s failed with %o', id, updatedPost.error)
		console.info(`Post ${id} updated with score ${score}`) 
	}

	/** User */
	if (table === 'user') {
		// User score
		const profile_pic_score = await assignRandomScoreAsync() // Fake calculation
		console.log({  table, id, url, profile_pic_score })
		// User Update
		const updatedUser = await supabaseService
			.from('user')
			.update({ profile_pic_score })
			.eq('id', id)
			.eq('profile_pic', url)
			.select()
		if (updatedUser.error) console.error('Upadate of user %s failed with %o', id, updatedUser.error)
		console.info(`User ${id} updated with score ${profile_pic_score}`)
	}

	return new Response(JSON.stringify('ok'), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
})
