import { supabaseService } from '../utils/database/supabase-client.ts'
import { Tables } from '../utils/database/types/database.types.ts'
import { executeHammingDistance } from './execute-hamming-distance.ts'

type HandlePostDuplicateRequest = {
	currentPost: Tables<'post'>
	path: string
}

export const handlePostDuplicate = async ({ currentPost, path }: HandlePostDuplicateRequest): Promise<boolean> => {
	// Check the hamming_distance HERE
	const { mediaHash, records } = await executeHammingDistance({ path, table: 'post' })

	if (records !== null) {
		// Delete Media
		const updatedPost = await supabaseService.from('post').update({ media_url: null }).eq('id', currentPost.id).select()
		// console.log({ updatedPostMediaHash })
		if (updatedPost.error) throw new Error(updatedPost.error.message)

		const deleteMedia = await supabaseService.storage.from('global').remove([path])
		if (deleteMedia.error) throw new Error(deleteMedia.error.message)
		return true
	}
	// save the media hash in the post
	const updatedPostMediaHash = await supabaseService
		.from('post')
		.update({ media_hash: mediaHash })
		.eq('id', currentPost.id)
		.select()
	// console.log({ updatedPostMediaHash })
	if (updatedPostMediaHash.error) throw updatedPostMediaHash.error
	return false
}
