import { StorageApiError } from 'npm:@supabase/storage-js@2.5.5'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { LastProfilePicData, PostRecord, UserRecord } from '../utils/types/common-types.ts'
import { CheckIsDuplicateResponse, checkIsDuplicate } from './check-duplicate.ts'
import { postHandler } from './post-handler.ts'
import { resetUserModeration } from '../utils/functions/reset-moderation.ts'
import { userPictureHandler } from './user-picture-handler.ts'
import { resetPostModeration } from '../utils/functions/reset-moderation.ts'
import { ImageOptimizer } from '../utils/functions/image-optimizer.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { check24HoursProfilePicRetries, resetProfilePicRetries } from '../notation/utils/update-profile-pic-retries.ts'
import { check24HoursPostRetries, resetPostRetries } from '../notation/utils/update-post-retries.ts'
import { postFolderDeletion } from '../storage-folder-deletion/post-folder-deletion-processing.ts'
import { deleteImage } from '../utils/functions/delete-image.ts'
import { deletePostVectors, deleteProfilePictureVectors } from '../utils/functions/delete-vectors.ts'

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

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		/** Get value from webhook */
		const payload: WebhookPayload = await req.json()

		/** Handle Post */
		if (payload.table === 'post' && payload.type === 'UPDATE') {
			const NEW_POST = payload.record as PostRecord
			const OLD_POST = payload.old_record as PostRecord

			/** Verify if the post has an updated media */
			if (NEW_POST.media_url === null || NEW_POST.media_url === '') return logger.fatalWarn(ErrorCodes.parameter_invalid, `No media to check for post ${NEW_POST.id}.`)
			if (OLD_POST.media_url === NEW_POST.media_url) return logger.fatalWarn(ErrorCodes.parameter_invalid, `'media_url' has not changed for post ${NEW_POST.id}.`)

			/** Delete old media */
			if (OLD_POST.media_url && OLD_POST.media_url !== '') {
				/** Delete vectors */
				try {
					const isDeleted = await deletePostVectors({
						postId: NEW_POST.id,
						path: OLD_POST.media_url,
						supabase: supabaseService,
						logger,
					})
					if (!isDeleted) logger.warn(ErrorCodes.media_vector_not_found, `No vector of post ${NEW_POST.id} could be deleted.`)
				} catch (e) {
					logger.error(ErrorCodes.media_vector_delete_failed, e)
				}

				/** Delete file */
				try {
					await deleteImage({
						url: OLD_POST.media_url,
						type: payload.table,
						supabase: supabaseService,
						logger,
					})
				} catch (e) {
					logger.error(ErrorCodes.storage_error, e)
				}
			}

			/** Check prompt */
			if (!NEW_POST.prompt_id) return logger.fatalError(ErrorCodes.parameter_invalid, `No prompt to check for post ${NEW_POST.id}.`)
			else {
				const { data: promptData, error: promptError } = await supabaseService
					.from('prompt')
					.select('*')
					.eq('id', NEW_POST.prompt_id)
					.single()
				if (promptError) return logger.fatalError(ErrorCodes.prompt_not_found, promptError)
				if (!promptData) return logger.fatalError(ErrorCodes.prompt_not_found, `Prompt ${NEW_POST.prompt_id} not found.`)
				if (promptData.is_enabled === false) return logger.fatalError(ErrorCodes.prompt_not_active, `Prompt ${NEW_POST.prompt_id} is not enabled.`)

				/** Check prompt payment */
				if (promptData && promptData.price && promptData.price > 0) {
					let paidAmount = 0
					const { data: txData, error: txError } = await supabaseService
						.from('transaction')
						.select('*')
						.eq('prompt_id', NEW_POST.prompt_id)
						.eq('type', 'payment_prompt')
						.in('status', ['success'])
					if (txError) logger.error(ErrorCodes.internal_server_error, txError)
					if (txData && txData.length > 0) {
						for(const tx of txData) {
							paidAmount += tx.amount
						}
					}
					if (paidAmount < promptData.price) return logger.fatalError(ErrorCodes.prompt_not_paid, `Post ${NEW_POST.id} with prompt ${NEW_POST.prompt_id} has not been paid. Paid: ${paidAmount} XKO, Price: ${promptData.price} XKO.`)
				}

			}

			/** User data */
			const userResponse = await supabaseService
				.from('user')
				.select('*')
				.eq('id', NEW_POST.user_id)
			if (userResponse && userResponse.error) return logger.fatalError(ErrorCodes.user_not_found, userResponse.error)
			if (!userResponse || !userResponse.data || userResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_not_found, `User ${NEW_POST.user_id} not found.`)
			const user = userResponse.data[0]

			/** If post retries limit exceeded */
			if (user.retries_posts && user.retries_posts >= user.max_posts_per_day) {
				if (check24HoursPostRetries(user)) {
					/** Reset post retries limit */
					await resetPostRetries({ user, supabase: supabaseService, logger })
				} else {
					logger.error(ErrorCodes.post_retries_exceeded, `User ${NEW_POST.user_id} has exceeded post retries (${user.retries_posts} of ${user.max_posts_per_day}).`)
					/** Remove post */
					try {
						await supabaseService
							.from('post')
							.delete()
							.eq('id', NEW_POST.id)
					} catch (e) {
						logger.error(ErrorCodes.internal_server_error, e)
					}

					/** Remove files post */
					try {
						await postFolderDeletion(NEW_POST, logger)
					} catch (e) {
						logger.error(ErrorCodes.internal_server_error, e)
					}

					/** Remove vectors */
					try {
						const isDeleted = await deletePostVectors({
							postId: NEW_POST.id,
							path: NEW_POST.media_url,
							supabase: supabaseService,
							logger,
						})
						if (!isDeleted) logger.warn(ErrorCodes.media_vector_not_found, `No vector of post ${NEW_POST.id} could be deleted.`)
					} catch (e) {
						logger.error(ErrorCodes.media_vector_delete_failed, e)
					}

					return logger.fatalError(ErrorCodes.post_retries_exceeded, `User ${NEW_POST.user_id} has exceeded post retries (${user.retries_posts} of ${user.max_posts_per_day}).`)
				}
			}

			/** Reset old value moderation (handle trigger) */
			logger.debug({ moderation: OLD_POST.moderation })
			if (
				OLD_POST.moderation === 'duplicate' ||
				OLD_POST.moderation === 'unique'
			)  await resetPostModeration(NEW_POST.id, logger)

			const path = retrieveMediaPath(NEW_POST.media_url as string, payload.table)
			logger.debug({ path })

			const imageOptimizer = new ImageOptimizer({ path, supabase: supabaseService, logger })
			const base64String = await imageOptimizer.startOptimization()
			if (!base64String) return logger.fatalError(ErrorCodes.file_load_failed, 'Base64 generation has failed.')
			logger.debug(`Base64 height: ${base64String.length}.`)

			let check: CheckIsDuplicateResponse
			try {
				check = await checkIsDuplicate({
					base64: base64String,
					post: NEW_POST,
					logger,
				})
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}
			logger.debug({ check })

			return await postHandler(NEW_POST, check, logger)
		}

		/** Handle User */
		else if (payload.table === 'user' && payload.type === 'UPDATE') {
			const NEW_USER = payload.record as UserRecord
			const OLD_USER = payload.old_record as UserRecord

			/** Verify if the user has an updated picture */
			if (NEW_USER.profile_pic === null || NEW_USER.profile_pic === '') return logger.fatalWarn(ErrorCodes.parameter_invalid, `No profile picture to check for user ${NEW_USER.id}.`)
			if (OLD_USER.profile_pic === NEW_USER.profile_pic) return logger.fatalWarn(ErrorCodes.parameter_invalid, `'profile_pic' has not changed for user ${NEW_USER.id}.`)

			/** Delete old profile_pic if not profile_pic_original */
			if (OLD_USER.profile_pic && OLD_USER.profile_pic !== '' && OLD_USER.profile_pic !== OLD_USER.profile_pic_original) {
				/** Delete vectors */
				try {
					const isDeleted = await deleteProfilePictureVectors({
						userId: NEW_USER.id,
						path: OLD_USER.profile_pic,
						supabase: supabaseService,
						logger,
					})
					if (!isDeleted) logger.warn(ErrorCodes.media_vector_not_found, `No profile_pic vectors of user ${NEW_USER.id} could be deleted.`)
				} catch (e) {
					logger.error(ErrorCodes.media_vector_delete_failed, e)
				}

				/** Delete file */
				try {
					await deleteImage({
						url: OLD_USER.profile_pic,
						type: payload.table,
						supabase: supabaseService,
						logger,
					})
				} catch (e) {
					logger.error(ErrorCodes.storage_error, e)
				}
			}

			/** Cannot start duplicate checks if profile_pic reseted with original values */
			if (
				OLD_USER.last_profile_pic_data !== null &&
				NEW_USER.profile_pic === (OLD_USER.last_profile_pic_data as LastProfilePicData).profile_pic &&
				NEW_USER.profile_pic_score === (OLD_USER.last_profile_pic_data as LastProfilePicData).profile_pic_score
			) return logger.fatalWarn(ErrorCodes.parameter_invalid, `Cannot start duplicate checks on reset profile picture from user ${NEW_USER.id}.`)

			/** If profile pic retries limit exceeded */
			if (OLD_USER.retries_profile_pic && OLD_USER.retries_profile_pic >= OLD_USER.max_profile_pic_per_day) {
				if (check24HoursProfilePicRetries(OLD_USER)) {
					/** Reset profile pic retries limit */
					await resetProfilePicRetries({ user: OLD_USER, supabase: supabaseService, logger })
				} else {
					/** Remove vectors */
					try {
						const isDeleted = await deleteProfilePictureVectors({
							userId: NEW_USER.id,
							path: NEW_USER.profile_pic,
							supabase: supabaseService,
							logger,
						})
						if (!isDeleted) logger.warn(ErrorCodes.media_vector_not_found, `No profile_pic vectors of user ${NEW_USER.id} could be deleted.`)
					} catch (e) {
						logger.error(ErrorCodes.media_vector_delete_failed, e)
					}

					/** Remove file */
					try {
						await deleteImage({
							url: NEW_USER.profile_pic,
							type: payload.table,
							supabase: supabaseService,
							logger,
						})
					} catch (e) {
						logger.error(ErrorCodes.storage_error, e)
					}

					return logger.fatalError(ErrorCodes.profile_pic_retries_exceeded, `User ${NEW_USER.id} has exceeded profile picture retries (${OLD_USER.retries_profile_pic} of ${OLD_USER.max_profile_pic_per_day}).`)
				}
			}

			/** Reset old value moderation (handle trigger) */
			logger.debug({ profile_pic_moderation: OLD_USER.profile_pic_moderation })
			if (
				OLD_USER.profile_pic_moderation === 'duplicate' ||
				OLD_USER.profile_pic_moderation === 'unique'
			) await resetUserModeration(NEW_USER.id, logger)

			const path = retrieveMediaPath(NEW_USER.profile_pic as string, payload.table)
			logger.debug({ path })

			const imageProcessor = new ImageOptimizer({ path, supabase: supabaseService, logger })
			const base64String = await imageProcessor.startOptimization()
			if (!base64String) return logger.fatalError(ErrorCodes.file_load_failed, 'Base64 generation has failed.')
			logger.debug(`Base64 height: ${base64String.length}.`)

			let check: CheckIsDuplicateResponse
			try {
				check = await checkIsDuplicate({
					base64: base64String,
					user: NEW_USER,
					logger,
				})
				logger.debug({ check })
			} catch (error) {
				return logger.fatalError(ErrorCodes.moderation_failed, error)
			}

			return await userPictureHandler(NEW_USER, OLD_USER, check, logger)
		} else {
			return logger.fatalWarn(ErrorCodes.parameter_invalid, `Table ${payload.table} and type ${payload.type} not supported.`)
		}
	} catch (error) {
		if (error instanceof StorageApiError) logger.fatalError(ErrorCodes.storage_error, error)
		return logger.fatalError(ErrorCodes.internal_server_error, error)
	}
})
