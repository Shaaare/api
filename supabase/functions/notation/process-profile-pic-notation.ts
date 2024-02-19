import O from 'https://esm.sh/v135/@aws-crypto/supports-web-crypto@3.0.0/denonext/supports-web-crypto.mjs';
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { getSignedUrl } from '../utils/functions/getSignedUrl.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { UserRecord, UserUpdate } from '../utils/types/common-types.ts'
import { INotationRequest } from './index.ts'
import { OpenAIDetail, processOpenAINotation } from './process-openai-notation.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const IMAGE_RESIZE_HEIGHT_MAX = parseInt(Deno.env.get('IMAGE_RESIZE_HEIGHT_MAX') || '720')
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
  

		/** Notation */
		const path = retrieveMediaPath(profile_pic, table)
		const resizedProfilePicUrl = await getSignedUrl(path, IMAGE_RESIZE_HEIGHT_MAX)
		if (!resizedProfilePicUrl) throw new Error(`Resized profile pic not found for user ${id}`)
		const notationResponse = await processOpenAINotation({ media_url: resizedProfilePicUrl, detail: OPENAI_INPUT_IMAGE_DETAIL }, logger )
		const score = notationResponse.overallScore
		logger.info(`User ${id} profile pic score: ${score}`)

		/** If valid score */
		if (score >= NOTATION_SCORE_MIN) {
			/** New score */
			const values: UserUpdate = { profile_pic_score: score }
			
			/** Initialize original score */
			if (
				OLD.profile_pic === NEW.profile_pic &&
				OLD.profile_pic_original === NEW.profile_pic_original &&
				NEW.profile_pic === NEW.profile_pic_original
			) values.profile_pic_score_original = score

			logger.debug({ user: id, new_values: values })
	
			/** Save notation */
			const updateUser = await supabaseService
				.from('user')
				.update(values)
				.eq('id', id)
				.select()
			if (updateUser.error) {
				logger.error(ErrorCodes.db_update_failed, updateUser.error)
				throw new Error(`User ${id} profile pic score not updated.`)
			}
			if (!updateUser.data[0]) throw new Error(`Post ${id} profile pic score not updated.`)
			logger.success(`Post ${id} profile pic score updated with ${score}.`)
		} else {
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
			
			/** Update user */
			const updateUser = await supabaseService
				.from('user')
				.update({
					profile_pic: null,
					profile_pic_score: score,
					profile_pic_moderation: null,
				})
				.eq('id', id)
				.select()
			if (!updateUser) throw new Error(`User ${id} profile pic score not updated.`)
			if (updateUser.error) {
				logger.error(ErrorCodes.db_update_failed, updateUser.error)
				throw new Error(`User ${id} profile pic score not updated.`)
			}
			if (!updateUser.data[0]) throw new Error(`User ${id} profile pic score not updated.`)
      
			logger.error(ErrorCodes.profile_pic_rejected, `Score ${score} less than ${NOTATION_SCORE_MIN}. Profile picture of user ${id} has been reset.`)
		}
	}
}