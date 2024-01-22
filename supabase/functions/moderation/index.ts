import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { checkModeration } from './check-moderation.ts'
import { PostRecord } from './types.ts'
import { UserRecord } from './types.ts'
import { postHandler } from './post-handler.ts'
import { userPictureHandler } from './user-picture-handler.ts'
import { StorageApiError } from 'npm:@supabase/storage-js@2.5.5'

console.log('Start `moderation` EF')

interface WebhookPayload {
	type: 'UPDATE'
	table: 'post' | 'user'
	record: PostRecord | UserRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord
}



const retrievePath = (url: string, table: WebhookPayload['table']): string => {
	if(table === 'post') return new URL(url).pathname.replace(/.*?(?=post)/, '')
	if(table === 'user') return new URL(url).pathname.replace(/.*?(?=user)/, '')
	return ''
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
	try {
		// Get value from webhook
		const payload: WebhookPayload = await req.json()

		/** Handle Post */
		if (payload.table === 'post' && payload.type === 'UPDATE') {
			const currentPost = payload.record as PostRecord
			const oldPost = payload.old_record as PostRecord

			// Verify if the post has an updated media
			if (currentPost.media_url === null) throw new Error('No media to check')
			if (oldPost.media_url === currentPost.media_url) throw new Error('No media to check')

			const path = retrievePath(currentPost.media_url, payload.table)
			console.log({path})
			const { isValid, labels } = await checkModeration(path)
			await postHandler(currentPost, { isValid, labels }, path)
		}
		/** Handle User */
		if (payload.table === 'user' && payload.type === 'UPDATE') {
			const currentUser = payload.record as UserRecord
			const oldUser = payload.old_record as UserRecord

			// Verify if the user has an updated picture
			if (currentUser.profile_pic === null) throw new Error('No profile picture to check')
			if (oldUser.profile_pic === currentUser.profile_pic) throw new Error('No profile picture to check')
			
			const path = retrievePath(currentUser.profile_pic, payload.table)
			
			const { isValid, labels } = await checkModeration(path)
			await userPictureHandler(currentUser, { isValid, labels }, path)
		}
	} catch (error) {
		if(error instanceof StorageApiError) return ErrorResponse(error.name, error.message, error.status)
		return ErrorResponse(ErrorCodes.internal_server_error, error, 500)
	}
	return new Response(JSON.stringify('ok'), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
})
