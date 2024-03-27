import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { ImageOptimizer } from '../utils/functions/image-optimizer.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { INotationRequest } from './index.ts'
import { OpenAIDetail, processOpenAINotation } from './process-openai-notation.ts'
import { updateProfilePicRetries } from './utils/update-profile-pic-retries.ts'
import { getAnalysisUserPrompt } from './prompts/index.ts'
import { getScoringUserPrompt } from './prompts/index.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const IMAGE_OPTIMIZATION = (Deno.env.get('IMAGE_OPTIMIZATION') || 'false').toLowerCase() === 'true'
const OPENAI_INPUT_IMAGE_DETAIL = (Deno.env.get('OPENAI_INPUT_IMAGE_DETAIL') || 'low') as OpenAIDetail

const verifyProfilePicCondition = (NEW: UserRecord, OLD: UserRecord, logger: Logger): boolean => {
	let isValid = true

	if (NEW.profile_pic_moderation !== 'approved') {
		logger.warn(ErrorCodes.parameter_invalid, `User ${OLD.id} not approved by the moderation.`)
		isValid = false
	}

	if (NEW.profile_pic_moderation === OLD.profile_pic_moderation){
		logger.warn(ErrorCodes.parameter_invalid, `User ${OLD.id} moderation status not changed.`)
		isValid = false
	}

	if (OLD.has_user_approval) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${OLD.id} already approved.`)
		isValid = false
	}

	return isValid
}

export const processProfilePicNotation = async ({ table, record, old_record }: INotationRequest, logger: Logger) => {
	if (table !== 'user') throw new Error('Invalid table')

	const NEW = record as UserRecord
	const OLD = old_record as UserRecord
	const { id } = OLD

	if (verifyProfilePicCondition(NEW, OLD, logger)) {
		/** Prepare profile picture notation */
		const { profile_pic } = NEW
		if (!profile_pic) throw new Error(`User ${id} has no media.`)
		logger.debug({ user: id, profile_pic })

		/** Profile pic base64 */
		let profilePicBase64: string | null
		if (IMAGE_OPTIMIZATION) {
			profilePicBase64 = await ImageOptimizer.fetchBase64FromTxt(profile_pic)
		} else {
			const path = retrieveMediaPath(profile_pic, table)
			const imageOptimizer = new ImageOptimizer({ path, supabase: supabaseService, logger })
			profilePicBase64 = await imageOptimizer.fetchBase64()
		}
		if (!profilePicBase64) throw new Error(`Media ${profile_pic} from user ${id} not found.`)

		/** Image analysis */
		logger.debug({ detail: OPENAI_INPUT_IMAGE_DETAIL })
		const analysisPrompt = getAnalysisUserPrompt()
		const analysisResponse = await processOpenAINotation({
			mediaBase64: profilePicBase64,
			prompt: analysisPrompt,
			detail: OPENAI_INPUT_IMAGE_DETAIL,
		}, logger)

		/** Save analysis response to analysis_response from post in DB */
		const saveAnalysisResponse = await supabaseService
			.from('user')
			.update({
				analysis_response: analysisResponse,
			})
			.eq('id', id)
			.select()
		if (saveAnalysisResponse?.error) return logger.error(ErrorCodes.notation_failed, saveAnalysisResponse.error)
		if (!saveAnalysisResponse.data || saveAnalysisResponse.data.length === 0) return logger.error(ErrorCodes.notation_failed, `User ${id} profile picture analysis response saved has failed.`)
		logger.info(`User ${id} profile picture analysis response saved.`)

		/** Notation */
		const scoringPrompt = getScoringUserPrompt(analysisResponse)
		const scoringResponse = await processOpenAINotation({
			prompt: scoringPrompt,
			detail: OPENAI_INPUT_IMAGE_DETAIL,
		}, logger )
		const { score: scoreResponse, reason } = scoringResponse as { score: number, reason: string }
		const score = typeof scoreResponse === 'number' ? scoreResponse : Number(scoreResponse)
		logger.info(`User ${id} profile pic score ${score} with reason: ${reason}`)

		/** Update retries values */
		const userNewValues = updateProfilePicRetries({ user: OLD })

		/** If valid score */
		if (score >= NOTATION_SCORE_MIN) {
			/** New score */
			userNewValues.profile_pic_score = score
			userNewValues.scoring_reason = reason
			userNewValues.scoring_response = scoringResponse

			/** Initialize original score */
			if (
				OLD.profile_pic === NEW.profile_pic &&
				OLD.profile_pic_original === NEW.profile_pic_original &&
				NEW.profile_pic === NEW.profile_pic_original
			) userNewValues.profile_pic_score_original = score

			logger.debug({ user: id, new_values: userNewValues })

			/** Save notation */
			const updateUser = await supabaseService
				.from('user')
				.update(userNewValues)
				.eq('id', id)
				.select()
			if (updateUser.error) {
				logger.error(ErrorCodes.db_update_failed, updateUser.error)
				throw new Error(`User ${id} profile pic score not updated.`)
			}
			if (!updateUser.data[0]) throw new Error(`Post ${id} profile pic score not updated.`)
			logger.success(`Post ${id} profile pic score updated with ${score}.`)
		}

		/** If invalid score */
		else {
			logger.info(`User ${id} profile pic score not updated.`)

			/** Delete image in storage */
			const path = retrieveMediaPath(profile_pic, table)
			if (!path || path === '') throw new Error(`Path found from ${profile_pic}`)
			const deletedMedia = await supabaseService.storage.from('global').remove([path])
			if(deletedMedia.error) {
				logger.error(ErrorCodes.storage_error, deletedMedia.error)
				throw new Error(`Media deletion of post ${id} failed`)
			}
			if(deletedMedia.data) logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

			/** New score */
			userNewValues.profile_pic = null
			userNewValues.profile_pic_moderation = null
			userNewValues.profile_pic_score = score
			userNewValues.scoring_reason = reason
			userNewValues.analysis_response = scoringResponse

			/** Update user */
			const updateUser = await supabaseService
				.from('user')
				.update(userNewValues)
				.eq('id', id)
				.select()
			if (!updateUser) throw new Error(`User ${id} profile pic score not updated.`)
			if (updateUser.error) {
				logger.error(ErrorCodes.db_update_failed, updateUser.error)
				throw new Error(`User ${id} profile pic score not updated.`)
			}
			if (!updateUser.data[0]) throw new Error(`User ${id} profile pic score not updated.`)

			logger.error(ErrorCodes.notation_score_too_low, `Score ${score} less than ${NOTATION_SCORE_MIN}. Profile picture of user ${id} has been reset.`)
		}
	}
}