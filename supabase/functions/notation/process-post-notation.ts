import { supabaseService } from '../utils/database/supabase-client.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { INotationRequest } from './index.ts'
import { processOpenAINotation } from './process-openai-notation.ts'
import { getSignedUrl } from '../utils/functions/getSignedUrl.ts'
import { Resolutions } from '../utils/types/resolutions.ts';

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')

const verifyPostCondition = (NEW: PostRecord, OLD: PostRecord): boolean => {
	let isValid = true

	if (NEW.moderation !== 'approved') {
		console.error(`Post ${OLD.id} not approved by the moderation.`)
		isValid = false
	}

	if (NEW.moderation === OLD.moderation){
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

export const processPostNotation = async ({ table, record, old_record }: INotationRequest) => {
	if (table !== 'post') throw new Error('Invalid table')

	const NEW = record as PostRecord
	const OLD = old_record as PostRecord
	const { id, user_id } = OLD

	if (verifyPostCondition(NEW, OLD)) {
		/** Prepare post notation */
		// profile_pic
		let profile_pic: string | undefined
		const userResponse = await supabaseService
			.from('user')
			.select('profile_pic')
			.eq('id', user_id)
			.single()
		if (!userResponse || !userResponse.data) throw new Error(`User ${user_id} not found.`)
		if(userResponse.data.profile_pic) {
			const profile_pic_path = profile_pic ? retrieveMediaPath(profile_pic, table) : undefined
			if (profile_pic_path && profile_pic_path !== '') profile_pic = await getSignedUrl(profile_pic_path, Resolutions.HD720p, 180)	
		}

		// media_url
		let media_url: string | undefined
		if (NEW.media_url && NEW.media_url !== '') {
			const media_path = retrieveMediaPath(NEW.media_url, table)
			if (media_path && media_path !== '') media_url = await getSignedUrl(media_path, Resolutions.HD720p, 180)
		}
		if (!media_url) throw new Error(`Post ${id} media not found.`)

		console.info({ post: id, media_url, profile_pic })

		/** Notation */
		const data = await processOpenAINotation({ media_url, profile_pic, detail: 'low' })
		if (!data) throw new Error(`No data from OpenAI for post ${id}.`)
		if (!data.overallScore) throw new Error(`No score from OpenAI for post ${id}.`)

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
			if (!updatedPost.data[0]) throw new Error(`Post ${id} score not updated.`)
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
			if (!updatedPost) throw new Error(`Reset media_url and score of post ${id} failed.`)
			if (updatedPost.error) {
				console.error(updatedPost.error)
				throw new Error(`Upadate of post ${id} failed.`)
			}
			if (!updatedPost.data[0]) throw new Error(`Cannot reset 'score' and 'media_url'. Post not found with id ${id} and media ${media_url}.`)
			
			console.info(`'media_url' of post ${id} has been reset.`)
		}

	} else throw new Error(`Post ${id} notation canceled.`)
}