import { StorageApiError } from 'npm:@supabase/storage-js@2.5.5'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { CheckIsDuplicateResponse, checkIsDuplicate } from './check-duplicate.ts'
import { postHandler } from './post-handler.ts'
import { resetUserModeration } from '../utils/functions/reset-moderation.ts'
import { userPictureHandler } from './user-picture-handler.ts'
import { resetPostModeration } from '../utils/functions/reset-moderation.ts'
import { ImageOptimizer } from '../utils/functions/image-optimizer.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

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
			if (NEW_POST.media_url === null || NEW_POST.media_url === '') return logger.fatalWarn(ErrorCodes.parameter_invalid, `No media to check for post ${NEW_POST.id}.`)
			if (OLD_POST.media_url === NEW_POST.media_url) return logger.fatalWarn(ErrorCodes.parameter_invalid, `'media_url' has not changed for post ${NEW_POST.id}.`)

			/** Reset old value moderation (handle trigger) */
			if (
				OLD_POST.moderation === 'duplicate' ||
				OLD_POST.moderation === 'unique'
			)  {
				logger.debug('🏁 START resetting old moderation...')
				await resetPostModeration(NEW_POST.id, logger)
				logger.debug('🏳️ END resetting old moderation.')
			}

			logger.debug('🏁 START get media path...')
			const path = retrieveMediaPath(NEW_POST.media_url as string, payload.table)
			logger.debug('🏳️ END get media path.')

			logger.debug('🏁 START get base64...')
			const imageProcessor = new ImageOptimizer({ path, supabase: supabaseService, logger })
			const base64String = await imageProcessor.startOptimization()
			if (!base64String) return logger.fatalError(ErrorCodes.internal_server_error, 'No base64 to String has failed.')
			logger.debug('🏳️ END get base64.')

			logger.debug('🏁 START duplicate check...')
			let duplicate: CheckIsDuplicateResponse
			try {
				duplicate = await checkIsDuplicate(base64String, logger, NEW_POST.id, null)
				logger.debug({ duplicate })
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}
			logger.debug('🏳️ END duplicate check done.')
			
			logger.debug('🏁 START format response...')
			const response = await postHandler(NEW_POST, path, duplicate.isUnique, duplicate.vectorsId, logger)
			logger.debug('🏳️ END format response.')
			return response
		}
		/** Handle User */
		if (payload.table === 'user' && payload.type === 'UPDATE') {
			const NEW_USER = payload.record as UserRecord
			const OLD_USER = payload.old_record as UserRecord

			/** Verify if the user has an updated picture */
			if (NEW_USER.profile_pic === null || NEW_USER.profile_pic === '') return logger.fatalWarn(ErrorCodes.parameter_invalid, `No profile picture to check for user ${NEW_USER.id}.`)
			if (OLD_USER.profile_pic === NEW_USER.profile_pic) return logger.fatalWarn(ErrorCodes.parameter_invalid, `'profile_pic' has not changed for user ${NEW_USER.id}.`)

			/** Cannot start duplicate checks if profile_pic reseted with original values */
			if (
				OLD_USER.profile_pic_original !== null &&
				NEW_USER.profile_pic === OLD_USER.profile_pic_original &&
				NEW_USER.profile_pic_score === OLD_USER.profile_pic_score_original
			) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Cannot start duplicate checks on reset profile picture from user ${NEW_USER.id}.`)

			/** Reset old value moderation (handle trigger) */
			if (
				OLD_USER.profile_pic_moderation === 'duplicate' ||
				OLD_USER.profile_pic_moderation === 'unique'
			) await resetUserModeration(NEW_USER.id, logger)

			const path = retrieveMediaPath(NEW_USER.profile_pic as string, payload.table)
			logger.debug({ table: payload.table, type: payload.type, media_url: NEW_USER.profile_pic, path })

			logger.debug('🏁 START get base64...')
			const imageProcessor = new ImageOptimizer({ path, supabase: supabaseService, logger })
			const base64String = await imageProcessor.startOptimization()
			if (!base64String) return logger.fatalError(ErrorCodes.internal_server_error, 'No base64 to String has failed.')
			logger.debug('🏳️ END get base64.')

			let duplicate: CheckIsDuplicateResponse
			try {
				duplicate = await checkIsDuplicate(base64String, logger, null, NEW_USER.id)
				logger.debug({ duplicate })
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}

			return await userPictureHandler(NEW_USER, OLD_USER, path, duplicate.isUnique, duplicate.vectorsId, logger)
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
