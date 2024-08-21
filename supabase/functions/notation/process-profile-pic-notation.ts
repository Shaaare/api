import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { INotationRequest } from './index.ts'
import { updateProfilePicRetries } from './utils/update-profile-pic-retries.ts'
import { deleteImage } from '../utils/functions/delete-image.ts'
import { AIRequestType, IAnalysisRequest, IScoringRequest } from '../notation-openai-request/interfaces/openai-request.interface.ts'
import { deleteProfilePictureVectors } from '../utils/functions/delete-vectors.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')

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

		/** Analysis */
		logger.debug(`Analysis profile_pic of user ${id} started ...`)
		const analysisRequest: IAnalysisRequest = {
			type: AIRequestType.analysis,
			table,
			user_id: id,
			media_url: profile_pic,
		}
		const { data: analysisResponse, error: analysisError } = await supabaseService
			.functions
			.invoke(
				'notation-openai-request',
				{ body: analysisRequest },
			)
		if (analysisError) logger.error(ErrorCodes.openai_api_analysis_error, analysisError)

		/** Save analysis response to analysis_response from profile_pic in DB */
		const saveAnalysisResponse = await supabaseService
			.from('user')
			.update({
				analysis_response: analysisResponse,
			})
			.eq('id', id)
			.select()
		if (saveAnalysisResponse?.error) return logger.error(ErrorCodes.notation_failed, saveAnalysisResponse.error)
		if (!saveAnalysisResponse.data || saveAnalysisResponse.data.length === 0) return logger.error(ErrorCodes.notation_failed, `Saving of User-${id} profile picture analysis response has failed.`)
		logger.info(`User ${id} profile picture analysis response saved.`)

		/** Notation */
		const scoringRequest: IScoringRequest = {
			table,
			type: AIRequestType.scoring,
			analysisResponse,
		}
		const { data: scoringResponse, error: scoringError } = await supabaseService
			.functions
			.invoke(
				'notation-openai-request',
				{ body: scoringRequest },
			)
		logger.debug({ scoringResponse })
		if (scoringError) logger.error(ErrorCodes.openai_api_scoring_error, scoringError)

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
			if (!updateUser.data[0]) throw new Error(`User ${id} profile pic score not updated.`)
			logger.success(`User ${id} profile pic score updated with ${score}.`)
		}

		/** If invalid score */
		else {
			logger.info(`User ${id} profile pic score not updated.`)

			/** Delete image in storage */
			if (profile_pic) {
				try {
					/** Delete vectors */
					const isDeleted = await deleteProfilePictureVectors({
						userId: id,
						path: profile_pic,
						supabase: supabaseService,
						logger,
					})
					if (!isDeleted) logger.warn(ErrorCodes.media_vector_not_found, `No vector of profile_pic from user ${id} could be deleted.`)
				} catch (e) {
					logger.error(ErrorCodes.media_vector_delete_failed, e)
				}

				try {
					/** Delete file */
					await deleteImage({
						url: profile_pic,
						type: table,
						supabase: supabaseService,
						logger,
					})
				} catch (e) {
					logger.error(ErrorCodes.storage_error, e)
				}
			}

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