import { supabaseService } from '../utils/database/supabase-client.ts'
import { getSignedUrl } from '../utils/functions/getSignedUrl.ts';
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { INotationRequest } from './index.ts'
import { processOpenAINotation } from './process-openai-notation.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')

const verifyProfilePicCondition = (NEW: UserRecord, OLD: UserRecord): boolean => {
	let isValid = true

	if (NEW.profile_pic_moderation !== 'approved') {
		console.error(`Post ${OLD.id} not approved by the moderation.`)
		isValid = false
	}

	if (NEW.profile_pic_moderation === OLD.profile_pic_moderation){
		console.error(`Post ${OLD.id} moderation status not changed.`)
		isValid = false
	}

	if (OLD.has_user_approval) {
		console.error(`User ${OLD.id} already approved.`)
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
		let profile_pic: string | undefined
		if (!NEW.profile_pic || NEW.profile_pic === '') throw new Error(`User ${OLD.id} has no media.`)
		const storage_profile_pic = await supabaseService
			.storage
			.from('global')
			.getPublicUrl(NEW.profile_pic)
		if(storage_profile_pic?.data?.publicUrl) {
			profile_pic = storage_profile_pic.data.publicUrl
		}
		if (!profile_pic) throw new Error(`User ${id} has no media.`)
    
		console.info({ user: id, profile_pic })
  
		const profile_pic_path = profile_pic ? retrieveMediaPath(profile_pic, table) : undefined

		const profile_pic_public_url = profile_pic_path ? await getSignedUrl(profile_pic_path, 180) : undefined

		if (!profile_pic_public_url) throw new Error(`Profile picture ${profile_pic} not found.`)

		/** Notation */
		const data = await processOpenAINotation({ url: profile_pic_public_url, detail: 'low' })
		if (!data) throw new Error('No data from OpenAI')
		if (!data.overallScore) throw new Error('No score from OpenAI')

		/** Score malus */
		let score = data.overallScore
		if (data.exceptionality < 0.05) score = score - 5
		if (!data.isPositiveEmotion) score = score - 5
		if (!data.isPresent) score = score - 5
		if (!data.brands.length || data.brands.length === 0) score = score - 5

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
				console.error(updateUser.error)
				throw new Error(`User ${id} profile pic score not updated.`)
			}
			if (!updateUser.data[0]) throw new Error(`Post ${id} profile pic score not updated.`)
			console.info(`Post ${id} profile pic score updated with ${score}.`)
		}else{
			console.info(`User ${id} profile pic score not updated.`)

			/** Delete image in storage */
			const path = retrieveMediaPath(profile_pic, table)
			if (!path || path === '') throw new Error(`Path found from ${profile_pic}`)
			const deletedMedia = await supabaseService.storage.from('global').remove([path])
			if(deletedMedia.error) {
				console.error(deletedMedia.error)
				throw new Error(`Media deletion of post ${id} failed`)
			}
			if(deletedMedia.data) console.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)
			
			/** Update user */
			const updateUser = await supabaseService
				.from('user')
				.update({
					profile_pic: null,
					profile_pic_score: score,
				})
				.eq('id', id)
				.eq('profile_pic', profile_pic)
				.select()
			if (!updateUser) throw new Error(`User ${id} profile pic score not updated.`)
			if (updateUser.error) {
				console.error(updateUser.error)
				throw new Error(`User ${id} profile pic score not updated.`)
			}
			if (!updateUser.data[0]) throw new Error(`User ${id} profile pic score not updated.`)
      
			console.info(`Reset profile pic of user ${id}`)
		}

	} else throw new Error(`User ${id} Profile picture notation canceled.`)
}