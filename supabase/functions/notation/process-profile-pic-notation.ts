import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { getSignedUrl } from '../utils/functions/getSignedUrl.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { INotationRequest } from './index.ts'
import { OpenAIDetail, processOpenAINotation } from './process-openai-notation.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const IMAGE_RESIZE_HEIGHT_MAX = parseInt(Deno.env.get('IMAGE_RESIZE_HEIGHT_MAX') || '720')
const OPENAI_INPUT_IMAGE_DETAIL = (Deno.env.get('OPENAI_INPUT_IMAGE_DETAIL') || 'low') as OpenAIDetail

const verifyProfilePicCondition = (NEW: UserRecord, OLD: UserRecord): boolean => {
	let isValid = true

	if (NEW.profile_pic_moderation !== 'approved') {
		Logger.error(ErrorCodes.parameter_invalid, `User ${OLD.id} not approved by the moderation.`)
		isValid = false
	}

	if (NEW.profile_pic_moderation === OLD.profile_pic_moderation){
		Logger.error(ErrorCodes.parameter_invalid, `User ${OLD.id} moderation status not changed.`)
		isValid = false
	}

	if (OLD.has_user_approval) {
		Logger.error(ErrorCodes.parameter_invalid, `User ${OLD.id} already approved.`)
		isValid = false
	}

	return isValid
}

export const processProfilePicNotation = async ({ table, record, old_record }: INotationRequest) => {
	if (table !== 'user') throw new Error('Invalid table')

	const NEW = record as UserRecord
	const OLD = old_record as UserRecord
	const { id } = OLD

	if (verifyProfilePicCondition(NEW, OLD)) {
		/** Prepare profile picture notation */
		const { profile_pic } = NEW
		if (!profile_pic) throw new Error(`User ${id} has no media.`)
    
		Logger.debug({ user: id, profile_pic })
  

		/** Notation */
		const path = retrieveMediaPath(profile_pic, table)
		const resizedProfilePicUrl = await getSignedUrl(path, IMAGE_RESIZE_HEIGHT_MAX)
		if (!resizedProfilePicUrl) throw new Error(`Resized profile pic not found for user ${id}`)
		const notationResponse = await processOpenAINotation({ media_url: resizedProfilePicUrl, detail: OPENAI_INPUT_IMAGE_DETAIL } )
		const score = notationResponse.overallScore
		Logger.info(`User ${id} profile pic score: ${score}`)

		/** If valid score */
		if (score >= NOTATION_SCORE_MIN) {
			/** Save natation */
			const updateUser = await supabaseService
				.from('user')
				.update({ 
					profile_pic_score: score,
				})
				.eq('id', id)
				.select()
			if (updateUser.error) {
				Logger.error(ErrorCodes.db_update_failed, updateUser.error)
				throw new Error(`User ${id} profile pic score not updated.`)
			}
			if (!updateUser.data[0]) throw new Error(`Post ${id} profile pic score not updated.`)
			Logger.info(`Post ${id} profile pic score updated with ${score}.`)
		}else{
			Logger.info(`User ${id} profile pic score not updated.`)

			/** Delete image in storage */
			const path = retrieveMediaPath(profile_pic, table)
			if (!path || path === '') throw new Error(`Path found from ${profile_pic}`)
			const deletedMedia = await supabaseService.storage.from('global').remove([path])
			if(deletedMedia.error) {
				Logger.error(ErrorCodes.storage_error, deletedMedia.error)
				throw new Error(`Media deletion of post ${id} failed`)
			}
			if(deletedMedia.data) Logger.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)
			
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
				Logger.error(ErrorCodes.db_update_failed, updateUser.error)
				throw new Error(`User ${id} profile pic score not updated.`)
			}
			if (!updateUser.data[0]) throw new Error(`User ${id} profile pic score not updated.`)
      
			Logger.info(`Reset profile pic of user ${id}`)
		}

	} else throw new Error(`User ${id} Profile picture notation canceled.`)
}