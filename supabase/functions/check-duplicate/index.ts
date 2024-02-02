import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { StorageApiError } from 'npm:@supabase/storage-js@2.5.5'
import { handlePostDuplicate } from './handle-post-duplicate.ts'
import { handleUserDuplicate } from './handle-user-duplicate.ts'

console.log('Start `check-duplicate` EF')

interface WebhookPayload {
	type: 'UPDATE'
	table: 'post' | 'user'
	record: PostRecord | UserRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord
}

/**
 * @Note This function will be triggered before the moderation
 * @Note The moderation will be triggered by the update of the image_hash/embedding field's. And not by the media_url field
 */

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

			const path = retrieveMediaPath(currentPost.media_url, payload.table)
			// Check if duplicate
			const isDuplicate = await handlePostDuplicate({ currentPost, path })
			if(isDuplicate) return ErrorResponse(ErrorCodes.duplicated, 'Media seem to be a duplicate', 401)
		}
		/** Handle User */
		if (payload.table === 'user' && payload.type === 'UPDATE') {
			const currentUser = payload.record as UserRecord
			const oldUser = payload.old_record as UserRecord

			// Verify if the user has an updated picture
			if (currentUser.profile_pic === null) throw new Error('No profile picture to check')
			if (oldUser.profile_pic === currentUser.profile_pic) throw new Error('No profile picture to check')

			const path = retrieveMediaPath(currentUser.profile_pic, payload.table)

			// Check if duplicate
			const isDuplicate = await handleUserDuplicate({ currentUser, path })
			if(isDuplicate) return ErrorResponse(ErrorCodes.duplicated, 'Media seem to be a duplicate', 401)
		}
	} catch (error) {
		if (error instanceof StorageApiError) return ErrorResponse(error.name, error.message, error.status)
		return ErrorResponse(ErrorCodes.internal_server_error, error, 500)
	}
	return new Response(JSON.stringify('ok'), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
})