import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { checkModeration } from './check-moderation.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { postHandler } from './post-handler.ts'
import { userPictureHandler } from './user-picture-handler.ts'
import { StorageApiError } from 'npm:@supabase/storage-js@2.5.5'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

console.log('Start `moderation` EF')

interface WebhookPayload {
	type: 'UPDATE'
	table: 'post' | 'user'
	record: PostRecord | UserRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord
}

const resetModeration = async (table: 'post' | 'user', id: number) => {
	/** Reset post moderation */
	if (table === 'post') {
		const postResponse = await supabaseService
			.from('post')
			.update({
				moderation: null,
				score: null,
				has_user_approval: false,
			})
			.eq('id', id)
			.select()
		if (postResponse.error) console.error(`Post ${id} moderation reset failed with %o`, postResponse.error)
		if (postResponse.data?.length === 0) console.error(`Moderation status of post ${id} not reset.`)
		console.log(`Post ${id} moderation reset with status %s`, postResponse.statusText)
	}

	/** Reset user profile_pic_moderation */
	else if (table === 'user') {
		const userResponse = await supabaseService
			.from('user')
			.update({
				profile_pic_moderation: null,
				profile_pic_score: null,
				has_user_approval: false,
			})
			.eq('id', id)
			.select()
		if (userResponse.error) console.error(`User ${id} moderation reset failed with %o`, userResponse.error)
		if (userResponse.data?.length === 0) console.error(`Profile picture moderation status of user ${id} not reset.`)
		console.log(`User ${id} moderation reset with status %s`, userResponse.statusText)
	}
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
	try {
		// Get value from webhook
		const payload: WebhookPayload = await req.json()

		/** Handle Post */
		if (payload.table === 'post' && payload.type === 'UPDATE') {
			const NEW_POST = payload.record as PostRecord
			const OLD_POST = payload.old_record as PostRecord

			// Verify if the post has an updated media
			if (NEW_POST.media_url === null) throw new Error('No media to check')
			if (OLD_POST.media_url === NEW_POST.media_url) throw new Error('\'media_url\' has not changed.')
			
			/** Require has_user_approval === false */
			if (NEW_POST.has_user_approval) throw new Error(`Cannot reward post ${NEW_POST.id} because has_user_approval is at 'true'.`)

			/** Reset old values from score and moderation */
			await resetModeration(payload.table, NEW_POST.id)

			const path = retrieveMediaPath(NEW_POST.media_url, payload.table)
			console.info({ table: payload.table, type: payload.type, media_url: NEW_POST.media_url, path })

			const { isValid, labels } = await checkModeration(path)
			await postHandler(NEW_POST, { isValid, labels }, path)
		}
		/** Handle User */
		if (payload.table === 'user' && payload.type === 'UPDATE') {
			const NEW_USER = payload.record as UserRecord
			const OLD_USER = payload.old_record as UserRecord

			/** Require has_user_approval === false */
			if (NEW_USER.has_user_approval) throw new Error(`Cannot reward user ${NEW_USER.id} because has_user_approval is at 'true'.`)

			/** Verify if the user has an updated picture */
			if (NEW_USER.profile_pic === null) throw new Error('No profile picture to check')
			if (OLD_USER.profile_pic === NEW_USER.profile_pic) throw new Error('\'profile_pic\' has not changed.')
			
			/** Reset old values from score and moderation */
			await resetModeration(payload.table, NEW_USER.id)
			
			const path = retrieveMediaPath(NEW_USER.profile_pic, payload.table)
			console.info({ table: payload.table, type: payload.type, media_url: NEW_USER.profile_pic, path })
			
			const { isValid, labels } = await checkModeration(path)
			await userPictureHandler(NEW_USER, { isValid, labels }, path)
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
