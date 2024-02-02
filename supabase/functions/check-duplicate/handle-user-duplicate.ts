import { supabaseService } from '../utils/database/supabase-client.ts'
import { Tables } from '../utils/database/types/database.types.ts'
import { executeHammingDistance } from './execute-hamming-distance.ts'

type HandleUserDuplicateRequest = {
	currentUser: Tables<'user'>
	path: string
}

export const handleUserDuplicate = async ({ currentUser, path }: HandleUserDuplicateRequest): Promise<boolean> => {
	// Check the hamming_distance HERE
	const { mediaHash, records } = await executeHammingDistance({ path, table: 'user' })
	console.log('handleUserDuplicate',{ mediaHash, records })

	if (records.length > 0) {
		// Delete Media
		const updatedUser = await supabaseService.from('user').update({ profile_pic: null, media_hash: null }).eq('id', currentUser.id).select()
		if (updatedUser.error) throw new Error(updatedUser.error.message)

		const deleteMedia = await supabaseService.storage.from('global').remove([path])
		if (deleteMedia.error) throw new Error(deleteMedia.error.message)
		return true
	}
	// save the media hash in the post
	const updatedUserMediaHash = await supabaseService
		.from('user')
		.update({ media_hash: mediaHash })
		.eq('id', currentUser.id)
		.select()
	if (updatedUserMediaHash.error) throw updatedUserMediaHash.error
	return false
}
