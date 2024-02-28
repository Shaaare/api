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
import { ModerationResponse } from './check-moderation.ts'

interface WebhookPayload {
	type: 'UPDATE'
	table: 'post' | 'user'
	record: PostRecord | UserRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord
}

const resetModeration = async (table: 'post' | 'user', id: number, logger: Logger) => {
	/** Reset post moderation */
	if (table === 'post') {
		const postResponse = await supabaseService
			.from('post')
			.update({
				score: null,
				has_user_approval: false,
			})
			.eq('id', id)
			.select()
		if (postResponse.error) logger.fatalError(ErrorCodes.db_update_failed, postResponse.error)
		if (postResponse.data?.length === 0) logger.fatalError(ErrorCodes.db_update_failed, `Reset moderation status of post ${id} as failed.`)
		logger.debug(`Post ${id} moderation reset: ${postResponse.statusText}`)
	}

	/** Reset user profile_pic_moderation */
	else if (table === 'user') {
		const userResponse = await supabaseService
			.from('user')
			.update({
				profile_pic_score: null,
				has_user_approval: false,
			})
			.eq('id', id)
			.select()
		if (userResponse.error) logger.fatalError(ErrorCodes.db_update_failed, userResponse.error)
		if (userResponse.data?.length === 0) logger.fatalError(ErrorCodes.db_update_failed, `Reset profile_pict_moderation status of user ${id} as failed.`)
		logger.debug(`User ${id} moderation reset: ${userResponse.statusText}`)
	}
}

Deno.serve(async (req) => {
	const logger = new Logger()
	
	logger.debug('Start `moderation` EF')

	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)
	try {
		// Get value from webhook
		const payload: WebhookPayload = await req.json()

		/** Handle Post */
		if (payload.table === 'post' && payload.type === 'UPDATE') {
			const NEW_POST = payload.record as PostRecord
			const OLD_POST = payload.old_record as PostRecord

			// Verify if the post media is marked as unique
			if (NEW_POST.moderation !== 'unique') return logger.fatalWarn(ErrorCodes.parameter_invalid, `Media not marked as unique for post ${NEW_POST.id}.`)
			else if (NEW_POST.moderation === OLD_POST.moderation){
				logger.warn(ErrorCodes.parameter_invalid, `Post ${OLD_POST.id} moderation status not changed.`)
			}
			// Verify if the post has an updated media
			if (NEW_POST.media_url === null) return logger.fatalWarn(ErrorCodes.parameter_invalid, `No media to check for post ${NEW_POST.id}.`)
			
			/** Require has_user_approval === false */
			if (NEW_POST.has_user_approval) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Post ${NEW_POST.id} already rewarded.`)

			/** Reset old values from score and moderation */
			await resetModeration(payload.table, NEW_POST.id, logger)

			const path = retrieveMediaPath(NEW_POST.media_url as string, payload.table)
			logger.debug({ table: payload.table, type: payload.type, media_url: NEW_POST.media_url, path })

			let moderation: ModerationResponse
			try {
				moderation = await checkModeration(path, logger)
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}
			const response = await postHandler(NEW_POST, moderation, path, logger)
			
			logger.debug(`Post ${NEW_POST.id} moderation process finished.`)
			if (typeof response !== 'boolean') return response
		}
		/** Handle User */
		if (payload.table === 'user' && payload.type === 'UPDATE') {
			const NEW_USER = payload.record as UserRecord
			const OLD_USER = payload.old_record as UserRecord

			// Verify if the post media is marked as unique
			if (NEW_USER.profile_pic_moderation !== 'unique') return logger.fatalWarn(ErrorCodes.parameter_invalid, `Media not marked as unique for post ${NEW_USER.id}.`)
			else if (NEW_USER.profile_pic_moderation === OLD_USER.profile_pic_moderation){
				logger.warn(ErrorCodes.parameter_invalid, `Post ${OLD_USER.id} moderation status not changed.`)
			}
			
			/** Require has_user_approval === false */
			if (NEW_USER.has_user_approval) return logger.fatalWarn(ErrorCodes.parameter_invalid, `User ${NEW_USER.id} profile picture already rewarded.`)

			/** Verify if the user has an updated picture */
			if (NEW_USER.profile_pic === null) return logger.fatalWarn(ErrorCodes.parameter_invalid, `No profile picture to check for user ${NEW_USER.id}.`)
			if (OLD_USER.profile_pic === NEW_USER.profile_pic) return logger.fatalWarn(ErrorCodes.parameter_invalid, `'profile_pic' has not changed for user ${NEW_USER.id}.`)
			
			/** Cannot start moderation if profile_pic reseted with original values */
			if (
				OLD_USER.profile_pic_original !== null &&
				NEW_USER.profile_pic === OLD_USER.profile_pic_original &&
				NEW_USER.profile_pic_score === OLD_USER.profile_pic_score_original
			) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Cannot start moderation on reset profile picture from user ${NEW_USER.id}.`)

			/** Reset old values from score and moderation */
			await resetModeration(payload.table, NEW_USER.id, logger)
			
			const path = retrieveMediaPath(NEW_USER.profile_pic as string, payload.table)
			logger.debug({ table: payload.table, type: payload.type, media_url: NEW_USER.profile_pic, path })
			
			let moderation: ModerationResponse
			try {
				moderation = await checkModeration(path, logger)
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}
			const response = await userPictureHandler(NEW_USER, moderation, path, logger)

			logger.debug(`User ${NEW_USER.id} profile picture moderation process finished.`)
			if (typeof response !== 'boolean') return response
		}
	} catch (error) {
		if (error instanceof StorageApiError) logger.fatalError(ErrorCodes.storage_error, error)
		return logger.fatalError(ErrorCodes.internal_server_error, error)
	}

	return new Response(JSON.stringify('ok'), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	})
})
