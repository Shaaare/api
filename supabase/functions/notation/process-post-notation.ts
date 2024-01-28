import { supabaseService } from '../utils/database/supabase-client.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { INatationRequest } from './index.ts'
import { processOpenAINotation } from './process-openai-notation.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')

const verifyPostCondition = (NEW: PostRecord, OLD: PostRecord): boolean => {
	let isValid = true

	if (NEW.moderation !== 'approved') {
		console.error(`Post ${OLD.id} not approved by the moderation.`)
		isValid = false
	}

	if (NEW.moderation !== OLD.moderation){
		console.error(`Post ${OLD.id} moderation status not changed.`)
		isValid = false
	}

	if (NEW.has_user_approval) {
		console.error(`Post ${OLD.id} already approved by user ${OLD.user_id}.`)
		isValid = false
	}

	if (OLD.status === 'published') {
		console.error(`Post ${OLD.id} already published.`)
		isValid = false
	}

	return isValid
}

export const processPostNotation = async ({ table, record, old_record }: INatationRequest) => {
	if (table !== 'post') throw new Error('Invalid table')

	const NEW = record as PostRecord
	const OLD = old_record as PostRecord

	if (verifyPostCondition(NEW, OLD)) {
		/** Prepare post notation */
		const selectResponse = await supabaseService
			.from('post')
			.select('id, media_url, user (profile_pic)')
			.eq('id', OLD.id)
			.eq('user.id', 'user_id')
			.single()
		if (!selectResponse || !selectResponse.data) throw new Error(`Post ${OLD.id} not found.`)

		/** Notation */
		const { id, media_url, user } = selectResponse.data
		if (!media_url || media_url === '') throw new Error(`Post ${OLD.id} has no media.`)
		let profile_pic: string | undefined
		if (user) profile_pic = user.profile_pic ? user.profile_pic : undefined
		console.info({ id, media_url, profile_pic })

		const data = await processOpenAINotation({ url: media_url, profilePictureUrl: profile_pic })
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
			const updatedPost = await supabaseService
				.from('post')
				.update({
					score,
					openai_response: JSON.stringify(data),
				})
				.eq('id', id)
				.select()
			if (updatedPost.error) {
				console.error(updatedPost.error)
				throw new Error(`Post ${OLD.id} score not updated.`)
			}
			if (!updatedPost.data[0]) throw new Error(`Post ${OLD.id} score not updated.`)
			console.info(`Post ${OLD.id} score updated with ${score}.`)
		}
		/** If not valid score */
		else {
			console.info(`Post ${id} has score less than ${NOTATION_SCORE_MIN}`)
  
			/** Delete image in storage */
			const path = retrieveMediaPath(media_url, table)
			if (!path || path === '') throw new Error(`Path found from ${media_url}`)
			const deletedMedia = await supabaseService.storage.from('global').remove([path])
			if(deletedMedia.error) {
				console.error(deletedMedia.error)
				throw new Error(`Media deletion of post ${id} failed`)
			}
			if(deletedMedia.data) console.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)
			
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
				.single()
			if (!updatedPost) throw new Error(`Reset media_url and score of post ${id} failed.`)
			if (updatedPost.error) {
				console.error(updatedPost.error)
				throw new Error(`Upadate of post ${id} failed.`)
			}
			if (!updatedPost.data) throw new Error(`Cannot reset media_url and score. Post not found with id ${id} and media url ${url}.`)
			
			console.info(`Reset media_url of post ${id}.`)
		}



	} else throw new Error(`Post ${OLD.id} notation canceled.`)
}