import { supabaseService } from '../utils/database/supabase-client.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { IScorePayload } from './index.ts'
import { _assignRandomScoreAsync } from './_assign-random-score.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')

export const processPostScore = async ({ table, id, url }: IScorePayload): Promise<void> => {
	if (table!== 'post') throw new Error(`Bad table ${table} in processPostScore`)
  
	/** Post score */
	const score = await _assignRandomScoreAsync() // Fake calculation
	console.info({  table, id, url, score })
      
	/** If valid score */
	if (score >= NOTATION_SCORE_MIN) {

		/** Post Update */
		const updatedPost = await supabaseService
			.from('post')
			.update({ score })
			.eq('id', id)
			.eq('media_url', url)
			.select()
			.single()
		console.log({updatedPost})
		if(!updatedPost) throw new Error(`Update score of post ${id} failed.`)
		if (updatedPost.error) {
			console.error(updatedPost.error)
			throw new Error(`Upadate of post ${id} failed.`)
		}
		if (!updatedPost.data) throw new Error(`Post not found with id ${id} and media url ${url}.`)

		console.info(`Post ${id} updated with score ${score}.`) 
	} 
      
	/** If not valid score */
	else {
		console.info(`Post ${id} has score less than ${NOTATION_SCORE_MIN}`)
  
		/** Delete image in storage */
		const path = retrieveMediaPath(url, table)
		if (!path || path === '') throw new Error(`Path found from ${url}`)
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
				score: null,
				has_user_approval: false,
				status: 'unpublished'
			})
			.eq('id', id)
			.eq('media_url', url)
			.select()
			.single()
		if (!updatedPost) throw new Error(`Reset media_url and score of post ${id} failed.`)
		if (updatedPost.error) {
			console.error(updatedPost.error)
			throw new Error(`Upadate of post ${id} failed.`)
		}
		if (!updatedPost.data) throw new Error(`Cannot reset media_url and score. Post not found with id ${id} and media url ${url}.`)
    
		console.info(`Post ${id} updated with score ${score}.`)
	}
}
