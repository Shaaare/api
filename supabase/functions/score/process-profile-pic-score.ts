import { supabaseService } from '../utils/database/supabase-client.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { IScorePayload } from './index.ts'
import { _assignRandomScoreAsync } from './_assign-random-score.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')

export const processProfilePicScore = async ({ table, id, url }: IScorePayload): Promise<void> => {
	if (table!== 'user') throw new Error(`Bad table ${table} in processProfilePicScore`)
  
	// User score
	const profile_pic_score = await _assignRandomScoreAsync() // Fake calculation
	console.info({  table, id, url, profile_pic_score })
	
	/** If valid score */
	if (profile_pic_score >= NOTATION_SCORE_MIN) {
        
		// User Update
		const updatedUser = await supabaseService
			.from('user')
			.update({
				profile_pic_score
			})
			.eq('id', id)
			.eq('profile_pic', url)
			.select()
		if (!updatedUser) throw new Error(`Update score of profile pic of user ${id} failed.`)
		if (updatedUser.error) {
			console.error(updatedUser.error)
			throw new Error(`Upadate of user ${id} failed.`)
		}
		if (!updatedUser.data[0]) throw new Error(`User not found with id ${id} and profile picture ${url}.`)    
		console.info(`Profile pic score of user ${id} has been updated to ${profile_pic_score}.`)
	}
  
	/** If not valid score */
	else {
		console.info(`User ${id} has profile picture score ${profile_pic_score} less than ${NOTATION_SCORE_MIN}.`)

		/** Delete image in storage */
		const path = retrieveMediaPath(url, table)
		if (!path || path === '') throw new Error(`Path found from ${url}`)
		const deletedMedia = await supabaseService.storage.from('global').remove([path])
		if(deletedMedia.error) {
			console.error(deletedMedia.error)
			throw new Error(`Media deletion of post ${id} failed.`)
		}
		if(deletedMedia.data) throw new Error(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

		/** User update */
		const updatedUser = await supabaseService
			.from('user')
			.update({
				profile_pic: null,
				profile_pic_score,
				profile_pic_moderation: null,
			})
			.eq('id', id)
			.eq('profile_pic', url)
			.select()
			.single()
		if (!updatedUser) throw new Error(`Reset profile picture and score of user ${id} failed.`)
		if (updatedUser.error) {
			console.error(updatedUser.error)
			throw new Error(`Upadate of user ${id} failed.`)
		}
		if (!updatedUser.data) throw new Error(`Cannot reset profile picture and score. User not found with id ${id} and profile picture ${url}.`)
		
		console.info(`User ${id} reset score ${profile_pic_score}.`)
	}
}
