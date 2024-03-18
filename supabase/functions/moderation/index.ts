import { ErrorCodes } from '../utils/error/codes.error.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { checkModeration } from './check-moderation.ts'
import { PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { postHandler } from './post-handler.ts'
import { userPictureHandler } from './user-picture-handler.ts'
import { StorageApiError } from 'npm:@supabase/storage-js@2.5.5'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { Logger } from '../utils/error/logger.ts'
import { ModerationResponse } from './check-moderation.ts'
import { supabaseService } from '../utils/database/supabase-client.ts';
import { ImageOptimizer } from '../utils/functions/image-optimizer.ts';

const IMAGE_OPTIMIZATION = (Deno.env.get('IMAGE_OPTIMIZATION') || 'false').toLowerCase() === 'true'

interface WebhookPayload {
	type: 'UPDATE'
	table: 'post' | 'user'
	record: PostRecord | UserRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord
}

Deno.serve(async (req) => {
	const logger = new Logger()
	
	logger.debug('Start `moderation` EF')

	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)
	try {
		/** Get value from webhook */
		const payload: WebhookPayload = await req.json()

		/** Handle Post */
		if (payload.table === 'post' && payload.type === 'UPDATE') {
			const NEW_POST = payload.record as PostRecord
			const OLD_POST = payload.old_record as PostRecord

			/** Verify if the post media is marked as unique */
			if (NEW_POST.moderation !== 'unique') return logger.fatalWarn(ErrorCodes.parameter_invalid, `Media not marked as unique for post ${NEW_POST.id}.`)
			else if (NEW_POST.moderation === OLD_POST.moderation) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Post ${OLD_POST.id} moderation status not changed.`)

			/** Verify if the post has an updated media */
			if (NEW_POST.media_url === null) return logger.fatalWarn(ErrorCodes.parameter_invalid, `No media to check for post ${NEW_POST.id}.`)
			
			/** Require has_user_approval === false */
			if (NEW_POST.has_user_approval) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Post ${NEW_POST.id} already rewarded.`)

			/** Post media_url moderation */
			logger.debug('🏁 START retrieving media path...')
			const path = retrieveMediaPath(NEW_POST.media_url as string, payload.table)
			logger.debug('🏳️ END retrieving media path.')

			/** Image bytes */
			logger.debug('🏁 START get image bytes...')
			let imageBytes: Uint8Array | null = null
			if (IMAGE_OPTIMIZATION) {
				imageBytes = await ImageOptimizer.fetchUint8ArrayFromTxt(NEW_POST.media_url)
			}	
			if (!IMAGE_OPTIMIZATION || !imageBytes) {
				const imageOptimizer = new ImageOptimizer({ path, supabase: supabaseService, logger })
				imageBytes = await imageOptimizer.fetchUint8Array()
			}
			if (!imageBytes) return logger.fatalError(ErrorCodes.storage_error, 'Image bytes not found.')	
			logger.debug('🏳️ END get image bytes.')

			/** Moderation check */
			logger.debug('🏁 START moderation check...')
			let moderation: ModerationResponse
			try {
				moderation = await checkModeration(NEW_POST.media_url, imageBytes, logger)
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}
			logger.debug('🏳️ END moderation check.')

			/** Format response */
			logger.debug('🏁 START moderation response processing...')
			const response = await postHandler(NEW_POST, moderation, path, logger)
			logger.debug('🏳️ END moderation response processing.')
			return response
		}
		/** Handle User */
		if (payload.table === 'user' && payload.type === 'UPDATE') {
			const NEW_USER = payload.record as UserRecord
			const OLD_USER = payload.old_record as UserRecord

			/** Verify if the post media is marked as unique */
			if (NEW_USER.profile_pic_moderation !== 'unique') return logger.fatalWarn(ErrorCodes.parameter_invalid, `Media not marked as unique for post ${NEW_USER.id}.`)
			else if (NEW_USER.profile_pic_moderation === OLD_USER.profile_pic_moderation)
				return logger.fatalWarn(ErrorCodes.parameter_invalid, `Post ${OLD_USER.id} moderation status not changed.`)
			
			/** Require has_user_approval === false */
			if (NEW_USER.has_user_approval) return logger.fatalWarn(ErrorCodes.parameter_invalid, `User ${NEW_USER.id} profile picture already rewarded.`)

			/** Verify if the user has an updated picture */
			if (NEW_USER.profile_pic === null) return logger.fatalWarn(ErrorCodes.parameter_invalid, `No profile picture to check for user ${NEW_USER.id}.`)
			
			/** User profile_pic path */
			const path = retrieveMediaPath(NEW_USER.profile_pic as string, payload.table)
			logger.debug({ table: payload.table, type: payload.type, media_url: NEW_USER.profile_pic, path })
			
			/** Image bytes */
			const imageOptimizer = new ImageOptimizer({ path, supabase: supabaseService, logger })
			const imageBytes = await imageOptimizer.fetchUint8Array()
			if (!imageBytes) return logger.fatalError(ErrorCodes.storage_error, 'Image bytes not found.')

			/** Moderation check */
			let moderation: ModerationResponse
			try {
				moderation = await checkModeration(NEW_USER.profile_pic, imageBytes, logger)
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}
			return await userPictureHandler(NEW_USER, moderation, path, logger)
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
