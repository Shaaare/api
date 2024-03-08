import { supabaseService } from '../utils/database/supabase-client.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { INotationRequest } from './index.ts'
import { processOpenAINotation } from './process-openai-notation.ts'
import { getSignedUrl } from '../utils/functions/getSignedUrl.ts'
import { OpenAIDetail } from './process-openai-notation.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { imageStorageToBase64String } from '../utils/functions/image-storage-to-base-64-string.ts';
import { imageUrlToBase64 } from '../utils/functions/url-to-base64.ts';

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const IMAGE_RESIZE_HEIGHT_MAX = parseInt(Deno.env.get('IMAGE_RESIZE_HEIGHT_MAX') || '720')
const OPENAI_INPUT_IMAGE_DETAIL = (Deno.env.get('OPENAI_INPUT_IMAGE_DETAIL') || 'low') as OpenAIDetail

const verifyPostCondition = (NEW: PostRecord, OLD: PostRecord, logger: Logger): boolean => {
	let isValid = true

	if (NEW.moderation !== 'approved') {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${OLD.id} not approved by the moderation.`)
		isValid = false
	}

	else if (NEW.moderation === OLD.moderation){
		logger.warn(ErrorCodes.parameter_invalid, `Post ${OLD.id} moderation status not changed.`)
		isValid = false
	}

	else if (NEW.has_user_approval) {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${OLD.id} already approved by user ${OLD.user_id}.`)
		isValid = false
	}

	else if (OLD.status === 'published') {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${OLD.id} already published.`)
		isValid = false
	}

	return isValid
}

export const processPostNotation = async ({ table, record, old_record, logger }: INotationRequest & { logger: Logger }) => {
	if (table !== 'post') throw new Error('Invalid table')

	const NEW = record as PostRecord
	const OLD = old_record as PostRecord
	const { id, user_id } = OLD

	if (verifyPostCondition(NEW, OLD, logger)) {
		// media_url
		const { media_url } = NEW
		if (!media_url) throw new Error(`Media ${NEW.media_url} from user ${user_id} not found.`)

		logger.debug({ post: id, media_url })

		// /** Notation */
		const path = retrieveMediaPath(media_url, table)
		const resizedMediaUrl = await getSignedUrl(path, IMAGE_RESIZE_HEIGHT_MAX)
		if (!resizedMediaUrl) throw new Error(`Resized profile pic not found for user ${id}`)
		const notationResponse = await processOpenAINotation({ media_url: resizedMediaUrl, detail: OPENAI_INPUT_IMAGE_DETAIL }, logger )
		const score = notationResponse.overallScore || 0
		logger.info(`User ${id} profile pic score: ${score}`)

		/** If valid score */
		if (score >= NOTATION_SCORE_MIN) {
			/** Save notation */
			const updatedPost = await supabaseService
				.from('post')
				.update({
					score,
					openai_response: JSON.stringify(notationResponse),
				})
				.eq('id', id)
				.select()
			if (updatedPost.error) {
				logger.error(ErrorCodes.db_update_failed, updatedPost.error)
				throw new Error(`Post ${OLD.id} score not updated.`)
			}
			if (!updatedPost.data[0]) throw new Error(`Post ${id} score not updated.`)
			logger.success(`Post ${OLD.id} score updated with ${score}.`)
		}

		/** If not valid score */
		else {
			logger.info(`Post ${id} has score less than ${NOTATION_SCORE_MIN}`)
  
			/** Delete image in storage */
			const path = retrieveMediaPath(media_url, table)
			if (!path || path === '') throw new Error(`Path found from ${media_url}`)
			const deletedMedia = await supabaseService.storage.from('global').remove([path])
			if(deletedMedia.error) {
				logger.error(ErrorCodes.storage_error, deletedMedia.error)
				throw new Error(`Media deletion of post ${id} failed`)
			}
			if(deletedMedia.data) logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)
			
			/** Update the post */
			const updatedPost = await supabaseService
				.from('post')
				.update({
					media_url: null,
					moderation: null,
					score,
					has_user_approval: false,
					status: 'unpublished'
				})
				.eq('id', id)
				.eq('media_url', media_url)
				.select()
			if (!updatedPost) throw new Error(`Reset media_url and score of post ${id} failed.`)
			if (updatedPost.error) {
				logger.error(ErrorCodes.db_update_failed, updatedPost.error)
				throw new Error(`Upadate of post ${id} failed.`)
			}
			if (!updatedPost.data[0]) throw new Error(`Cannot reset 'score' and 'media_url'. Post not found with id ${id} and media ${media_url}.`)
			
			logger.success(`'media_url' of post ${id} has been reset.`)
		}
	}
}