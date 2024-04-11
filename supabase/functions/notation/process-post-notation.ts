import { supabaseService } from '../utils/database/supabase-client.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { INotationRequest } from './index.ts'
import { processOpenAINotation } from './process-openai-notation.ts'
import { ImageOptimizer } from '../utils/functions/image-optimizer.ts'
import { OpenAIDetail } from './process-openai-notation.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { updatePostRetries } from './utils/update-post-retries.ts'
import { getAnalysisPostPrompt } from './prompts/index.ts'
import { getScoringPostPrompt } from './prompts/index.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const IMAGE_OPTIMIZATION = (Deno.env.get('IMAGE_OPTIMIZATION') || 'false').toLowerCase() === 'true'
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
		/** media_url */
		const { media_url } = NEW
		if (!media_url) throw new Error(`Media ${NEW.media_url} from user ${user_id} not found.`)
		logger.debug({ post: id, media_url })

		/** User data */
		const { data: user } = await supabaseService.from('user').select().eq('id', user_id).single()
		if (!user) throw new Error(`User ${user_id} not found.`)

		/** Media base64 */
		let mediaBase64: string | null
		if (IMAGE_OPTIMIZATION) {
			mediaBase64 = await ImageOptimizer.fetchBase64FromTxt(media_url)
		} else {
			const path = retrieveMediaPath(media_url, table)
			const imageOptimizer = new ImageOptimizer({ path, supabase: supabaseService, logger })
			mediaBase64 = await imageOptimizer.fetchBase64()
		}
		if (!mediaBase64) throw new Error(`Media ${media_url} from user ${user_id} not found.`)

		/** Image analysis */
		logger.debug({ detail: OPENAI_INPUT_IMAGE_DETAIL })
		const analysisPrompt = getAnalysisPostPrompt()
		const analysisResponse = await processOpenAINotation({
			mediaBase64,
			prompt: analysisPrompt,
			detail: OPENAI_INPUT_IMAGE_DETAIL,
		}, logger)

		/** Save analysis response to analysis_response from post in DB */
		const saveAnalysisResponse = await supabaseService
			.from('post')
			.update({
				analysis_response: analysisResponse,
			})
			.eq('id', id)
			.select()
		if (saveAnalysisResponse?.error) return logger.error(ErrorCodes.notation_failed, saveAnalysisResponse.error)
		if (!saveAnalysisResponse.data || saveAnalysisResponse.data.length === 0) return logger.error(ErrorCodes.notation_failed, `Saving of Post-${id} analysis response has failed.`)

		/** Notation */
		const scoringPrompt = getScoringPostPrompt(analysisResponse)
		const scoringResponse = await processOpenAINotation({
			prompt: scoringPrompt,
			detail: OPENAI_INPUT_IMAGE_DETAIL,
		}, logger)

		/** Save scoring response to scoring_response from post in DB */
		const saveScoringResponse = await supabaseService
			.from('post')
			.update({
				scoring_response: scoringResponse,
			})
			.eq('id', id)
			.select()
		if (saveScoringResponse?.error) return logger.error(ErrorCodes.notation_failed, saveScoringResponse.error)
		if (!saveScoringResponse.data || saveScoringResponse.data.length === 0) return logger.error(ErrorCodes.notation_failed, `Saving of Post-${id} scoring response has failed.`)

		const { score: scoreResponse, reason } = scoringResponse as { score: number, reason: string }
		const score = typeof scoreResponse === 'number' ? scoreResponse : Number(scoreResponse)
		logger.info(`User ${id} profile pic score ${score} with reason: ${reason}`)

		/** Update retries values */
		updatePostRetries({ user, supabase: supabaseService, logger })
			.then(() => logger.info(`User ${user_id} retries updated.`))
			.catch((err) => logger.error(ErrorCodes.user_update_failed, err))

		/** If valid score */
		if (score >= NOTATION_SCORE_MIN) {
			/** Save notation */
			const updatedPost = await supabaseService
				.from('post')
				.update({
					score,
					scoring_reason: reason,
					scoring_response: scoringResponse,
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

			/** Update retries values */
			updatePostRetries({ user, supabase: supabaseService, logger })
				.then(() => logger.info(`User ${user_id} retries updated.`))
				.catch((err) => logger.error(ErrorCodes.user_update_failed, err))

			/** Delete image in storage */
			const path = retrieveMediaPath(media_url, table)
			if (!path || path === '') throw new Error(`Path not found from ${media_url}`)
			const deletedMedia = await supabaseService.storage.from('global').remove([path])
			if(deletedMedia.error) {
				logger.error(ErrorCodes.storage_error, deletedMedia.error)
				throw new Error(`Media deletion of post ${id} has failed`)
			}
			if(deletedMedia.data) logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

			/** Update the post */
			const updatedPost = await supabaseService
				.from('post')
				.update({
					media_url: null,
					moderation: null,
					score,
					scoring_reason: reason,
					scoring_response: scoringResponse,
					has_user_approval: false,
					status: 'unpublished',
				})
				.eq('id', id)
				.eq('media_url', media_url)
				.select()
			if (!updatedPost) throw new Error(`Reset media_url and score of post ${id} has failed.`)
			if (updatedPost.error) {
				logger.error(ErrorCodes.db_update_failed, updatedPost.error)
				throw new Error(`Update of post ${id} has failed.`)
			}
			if (!updatedPost.data[0]) throw new Error(`Cannot reset 'score' and 'media_url'. Post not found with id ${id} and media ${media_url}.`)
			logger.error(ErrorCodes.notation_score_too_low, `Score ${score} less than ${NOTATION_SCORE_MIN}. Post ${id} has been reset.`)
		}
	}
}