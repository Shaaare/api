import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { processPostScore } from './process-post-score.ts'
import { processProfilePicScore } from './process-profile-pic-score.ts'

console.log('Start `score` EF')

export interface IScorePayload {
	table: 'post' | 'user'
	url: string
	id: number
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
	
	// Get payload from request
	const { table, url, id }: IScorePayload = await req.json()
	
	// Check payload
	if (table !== 'post' && table !== 'user') return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid element', 400)

	if (!table || !url || !id)
		return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing parameter, cannot get score.', 400)

	/** Post */
	if (table === 'post') {
		processPostScore({ table, id, url })
			.then(() => console.info(`Post ${id} score process finished.`))
			.catch(console.error)
	}

	/** User */
	if (table === 'user') {
		processProfilePicScore({ table, id, url })
			.then(() => console.info(`User ${id} profile pic score process finished.`))
			.catch(console.error)
	}

	return new Response(JSON.stringify('ok'), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
})
