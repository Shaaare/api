import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Logger } from '../error/logger.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { Database } from '../database/types/database.types.ts'

type DeletePostVectorsParams = {
  postId: number
  path: string
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const deletePostVectors = async ({ postId, path, supabase, logger }: DeletePostVectorsParams): Promise<boolean> => {
	const { count, data, error, status, statusText } = await supabase
		.from('media_vector')
		.delete()
		.eq('post_id', postId)
		.eq('file_url', path)
		.select()
	logger.debug({ type: 'post', count, data, error, status, statusText })

	if (error) {
		const e = new Error(`Delete vectors ${path} from post ${postId} has failed.`)
		logger.error(ErrorCodes.media_vector_delete_failed, e)
		logger.error(ErrorCodes.media_vector_delete_failed, error)
		return false
	}

	if (data && data.length > 0) {
		for(const vector of data) {
			logger.info(`Vector ${vector.id} of post ${postId} has been deleted.`)
		}
	}

	return true
}

type DeleteProfilePictureVectorsParams = {
  userId: number
  path: string
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const deleteProfilePictureVectors = async ({ userId, path, supabase, logger }: DeleteProfilePictureVectorsParams): Promise<boolean> => {
	const { count, data, error, status, statusText } = await supabase
		.from('media_vector')
		.delete()
		.eq('user_id', userId)
		.eq('file_url', path)
		.neq('notes', 'profile_pic_original')
		.select()
	logger.debug({ type: 'profile_pic', count, data, error, status, statusText })

	if (error) {
		const e = new Error(`Delete profile_pic vectors ${path} from user ${userId} has failed.`)
		logger.error(ErrorCodes.media_vector_delete_failed, e)
		logger.error(ErrorCodes.media_vector_delete_failed, error)
		return false
	}

	if (data && data.length > 0) {
		for(const vector of data) {
			logger.info(`Vector ${vector.id} from profile_pic of user ${userId} has been deleted.`)
		}
	}

	return true
}

export const deleteProfilePictureOriginalVectors = async ({ userId, path, supabase, logger }: DeleteProfilePictureVectorsParams): Promise<boolean> => {
	const { count, data, error, status, statusText } = await supabase
		.from('media_vector')
		.delete()
		.eq('user_id', userId)
		.eq('file_url', path)
		.eq('notes', 'profile_pic_original')
		.select()
	logger.debug({ type: 'profile_pic_original', count, data, error, status, statusText })

	if (error) {
		const e = new Error(`Delete profile_pic_original vectors ${path} from user ${userId} has failed.`)
		logger.error(ErrorCodes.media_vector_delete_failed, e)
		logger.error(ErrorCodes.media_vector_delete_failed, error)
		return false
	}

	if (data && data.length > 0) {
		for(const vector of data) {
			logger.info(`Vector ${vector.id} from profile_pic_original of user ${userId} has been deleted.`)
		}
	}

	return true
}