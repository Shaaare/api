import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { checkModeration } from './moderation.ts'
import { PostRecord } from './types.ts'
import { UserRecord } from './types.ts'
import { postHandler } from './post-handler.ts'
import { userPictureHandler } from './user-picture-handler.ts'

console.log('Hello from `moderation` Function!')

interface WebhookPayload {
	type: 'INSERT' | 'UPDATE'
	table: 'post' | 'user'
	record: PostRecord | UserRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
	try {
		// Get value from webhook
		const payload: WebhookPayload = await req.json()
		console.log({ payload })

		/** Handle Post */
		if (payload.table === 'post') {
			const currentPost = payload.record as PostRecord
			// Verify if the post has an updated media
			if (currentPost.media_url === null) throw new Error('No media to check')
			const { isValid, labels } = await checkModeration(currentPost.media_url)
			return postHandler(currentPost, { isValid, labels })
		}
		/** Handle User */
		if (payload.table === 'user') {
			const currentUser = payload.record as UserRecord
			// Verify if the user has an updated picture
			if (currentUser.profile_pic === null) throw new Error('No profile picture to check')
			const { isValid, labels } = await checkModeration(currentUser.profile_pic)
			return userPictureHandler(currentUser, { isValid, labels })
		}
	} catch (error) {
		return ErrorResponse(ErrorCodes.internal_server_error, error, 500)
	}
	return new Response(JSON.stringify('ok'), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
})
