import { ErrorCodes } from '../utils/error/codes.error.ts'
// import { ErrorResponse } from '../utils/error/error-response.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { StorageApiError } from 'npm:@supabase/storage-js@2.5.5'
import { CheckIsDuplicateResponse, checkIsDuplicate } from './check-duplicate.ts'
import { postHandler } from './post-handler.ts'
import { resetModeration } from '../utils/functions/reset-moderation.ts'
import { userPictureHandler } from './user-picture-handler.ts'

interface WebhookPayload {
	type: 'UPDATE'
	table: 'post' | 'user'
	record: PostRecord | UserRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord
}

Deno.serve(async (req) => {

	const logger = new Logger()
	logger.debug('Start `duplicate` EF')

	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

	try {
		// Get value from webhook
		const payload: WebhookPayload = await req.json()

		/** Handle Post */
		if (payload.table === 'post' && payload.type === 'UPDATE') {
			const NEW_POST = payload.record as PostRecord
			const OLD_POST = payload.old_record as PostRecord

			// Verify if the post has an updated media
			if (NEW_POST.media_url === null) return logger.fatalWarn(ErrorCodes.parameter_invalid, `No media to check for post ${NEW_POST.id}.`)
			if (OLD_POST.media_url === NEW_POST.media_url) return logger.fatalWarn(ErrorCodes.parameter_invalid, `'media_url' has not changed for post ${NEW_POST.id}.`)
			
			/** Require has_user_approval === false */
			if (NEW_POST.has_user_approval) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Post ${NEW_POST.id} already rewarded.`)

			const path = retrieveMediaPath(NEW_POST.media_url as string, payload.table)
			logger.debug({ table: payload.table, type: payload.type, media_url: NEW_POST.media_url, path })
			let duplicate: CheckIsDuplicateResponse
			try {
				duplicate = await checkIsDuplicate(path, logger, NEW_POST.id, null)
				logger.debug({ duplicate })
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}
			const response = postHandler(NEW_POST, path, duplicate.isUnique, duplicate.vectorsId, logger)
				
			logger.debug(`Duplicate checks of post ${NEW_POST.id} finished.`)
			if (typeof response !== 'boolean') return response
		}
		/** Handle User */
		if (payload.table === 'user' && payload.type === 'UPDATE') {
			const NEW_USER = payload.record as UserRecord
			const OLD_USER = payload.old_record as UserRecord

			/** Require has_user_approval === false */
			if (NEW_USER.has_user_approval) return logger.fatalWarn(ErrorCodes.parameter_invalid, `User ${NEW_USER.id} profile picture already rewarded.`)

			/** Verify if the user has an updated picture */
			if (NEW_USER.profile_pic === null) return logger.fatalWarn(ErrorCodes.parameter_invalid, `No profile picture to check for user ${NEW_USER.id}.`)
			if (OLD_USER.profile_pic === NEW_USER.profile_pic) return logger.fatalWarn(ErrorCodes.parameter_invalid, `'profile_pic' has not changed for user ${NEW_USER.id}.`)
			
			/** Cannot start duplicate checks if profile_pic reseted with original values */
			if (
				OLD_USER.profile_pic_original !== null &&
				NEW_USER.profile_pic === OLD_USER.profile_pic_original &&
				NEW_USER.profile_pic_score === OLD_USER.profile_pic_score_original
			) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Cannot start duplicate checks on reset profile picture from user ${NEW_USER.id}.`)

			/** Reset old values from score and moderation */
			await resetModeration(payload.table, NEW_USER.id, logger)
			
			const path = retrieveMediaPath(NEW_USER.profile_pic as string, payload.table)
			logger.debug({ table: payload.table, type: payload.type, media_url: NEW_USER.profile_pic, path })
			let duplicate: CheckIsDuplicateResponse
			try {
				duplicate = await checkIsDuplicate(path, logger, null, NEW_USER.id)
				logger.debug({ duplicate })
				
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}

			const response = userPictureHandler(NEW_USER, path, duplicate.isUnique, duplicate.vectorsId, logger)
			logger.debug(`Duplicate checks of user ${NEW_USER.id} picture finished.`)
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

