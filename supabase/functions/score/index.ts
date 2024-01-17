import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'

console.log('Hello from `score` Function!')

interface scorePayload {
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
	let response = ''
	// Get payload from request
	const { table, url, id }: scorePayload = await req.json()
	// Check payload
	if (table !== 'post' && table !== 'user') return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid element', 400)

	if (!table || !url || !id)
		return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing parameter, cannot get score.', 400)

	/** Post */
	if (table === 'post') {
		// Post score
		const score = await assignRandomScoreAsync() // Fake calculation
		console.log({ table, id, url, score })
		// Post Update
		const postUpdateResponse = await supabaseService.from(table).update({ score }).eq('id', id).select()
		console.log(postUpdateResponse.error)
		if (postUpdateResponse.error) return ErrorResponse(ErrorCodes.db_update_failed, postUpdateResponse.error.message, 500)
		response = `Post ${id} updated with score ${score}`
	}
	/** User */
	if (table === 'user') {
		// User score
		const profile_pic_score = await assignRandomScoreAsync() // Fake calculation
		console.log({  table, id, url, profile_pic_score })
		// User Update
		const userUpdateResponse = await supabaseService
			.from('user')
			.update({ profile_pic_score })
			.eq('id', id)
			.select()
		if (userUpdateResponse.error) return ErrorResponse(ErrorCodes.db_update_failed, userUpdateResponse.error.message, 500)
		response = `User ${id} updated with score ${profile_pic_score}`
	}
	return new Response(JSON.stringify(response), { headers: { 'Content-Type': 'application/json' } })
})

/* To invoke locally:

  1. Run `supabase start` (see: https://supabase.com/docs/reference/cli/supabase-start)
  2. Make an HTTP request:

  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/note' \
    --header 'Authorization: Bearer token' \
    --header 'Content-Type: application/json' \
    --data '{"name":"Functions"}'

*/
