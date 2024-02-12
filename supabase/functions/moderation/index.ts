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
import { Logger } from '../utils/error/logger.ts'
import { stringToBoolean } from '../utils/functions/string-to-boolean.ts'

const debug = stringToBoolean(Deno.env.get('DEBUG'))

Logger.info('Start `moderation` EF', debug)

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
		if (postResponse.error) Logger.fatalError(ErrorCodes.db_update_failed, postResponse.error)
		if (postResponse.data?.length === 0) Logger.fatalError(ErrorCodes.db_update_failed, `Reset moderation status of post ${id} as failed.`)
		Logger.info(`Post ${id} moderation reset: ${postResponse.statusText}`, debug)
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
		if (userResponse.error) Logger.fatalError(ErrorCodes.db_update_failed, userResponse.error)
		if (userResponse.data?.length === 0) Logger.fatalError(ErrorCodes.db_update_failed, `Reset profile_pict_moderation status of user ${id} as failed.`)
		Logger.info(`User ${id} moderation reset: ${userResponse.statusText}`, debug)
	}
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return Logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)
	try {
		// Get value from webhook
		const payload: WebhookPayload = await req.json()

		/** Handle Post */
		if (payload.table === 'post' && payload.type === 'UPDATE') {
			const NEW_POST = payload.record as PostRecord
			const OLD_POST = payload.old_record as PostRecord

			// Verify if the post has an updated media
			if (NEW_POST.media_url === null) return Logger.fatalWarn(ErrorCodes.parameter_invalid, `No media to check for post ${NEW_POST.id}.`, debug)
			if (OLD_POST.media_url === NEW_POST.media_url) return Logger.fatalWarn(ErrorCodes.parameter_invalid, `'media_url' has not changed for post ${NEW_POST.id}.`, debug)
			
			/** Require has_user_approval === false */
			if (NEW_POST.has_user_approval) return Logger.fatalWarn(ErrorCodes.parameter_invalid, `Post ${NEW_POST.id} already rewarded.`, debug)

			/** Reset old values from score and moderation */
			await resetModeration(payload.table, NEW_POST.id)

			const path = retrieveMediaPath(NEW_POST.media_url as string, payload.table)
			console.info({ table: payload.table, type: payload.type, media_url: NEW_POST.media_url, path })

			const { isValid, labels } = await checkModeration(path)
			await postHandler(NEW_POST, { isValid, labels }, path)
		}
		/** Handle User */
		if (payload.table === 'user' && payload.type === 'UPDATE') {
			const NEW_USER = payload.record as UserRecord
			const OLD_USER = payload.old_record as UserRecord

			/** Require has_user_approval === false */
			if (NEW_USER.has_user_approval) return Logger.fatalWarn(ErrorCodes.parameter_invalid, `User ${NEW_USER.id} profile picture already rewarded.`, debug)

			/** Verify if the user has an updated picture */
			if (NEW_USER.profile_pic === null) return Logger.fatalWarn(ErrorCodes.parameter_invalid, `No profile picture to check for user ${NEW_USER.id}.`, debug)
			if (OLD_USER.profile_pic === NEW_USER.profile_pic) return Logger.fatalWarn(ErrorCodes.parameter_invalid, `'profile_pic' has not changed for user ${NEW_USER.id}.`, debug)
			
			/** Reset old values from score and moderation */
			await resetModeration(payload.table, NEW_USER.id)
			
			const path = retrieveMediaPath(NEW_USER.profile_pic as string, payload.table)
			console.info({ table: payload.table, type: payload.type, media_url: NEW_USER.profile_pic, path })
			
			const { isValid, labels } = await checkModeration(path)
			await userPictureHandler(NEW_USER, { isValid, labels }, path)
		}
	} catch (error) {
		// if (error instanceof StorageApiError) return ErrorResponse(error.name, error.message, error.status)
		if (error instanceof StorageApiError) return Logger.fatalError(ErrorCodes.storage_error, error)
		return ErrorResponse(ErrorCodes.internal_server_error, error, 500)
	}

	return new Response(JSON.stringify('ok'), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
})
