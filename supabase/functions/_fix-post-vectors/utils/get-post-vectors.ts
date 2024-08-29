import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Logger } from '../../utils/error/logger.ts'
import { PostRecord, VectorRecord } from '../../utils/types/common-types.ts'
import { Database } from '../../utils/database/types/database.types.ts'
import { ErrorCodes } from '../../utils/error/codes.error.ts'

type GetPostVectorsParams = {
  post: PostRecord
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const getPostVectors = async ({ post, supabase, logger }: GetPostVectorsParams): Promise<VectorRecord[]> => {
	let result: VectorRecord[] = []
	const response = await supabase
		.from('media_vector')
		.select('*')
		.eq('post_id', post.id)
		.is('file_url', null)

	if (response.error) {
		logger.error(ErrorCodes.internal_server_error, response.error)
	} else if (response.data && response.data.length > 0) {
		result = response.data
	}
	return result
}

export const getPostFixedVectors = async ({ post, supabase, logger }: GetPostVectorsParams): Promise<VectorRecord[]> => {
	let result: VectorRecord[] = []
	if (post.media_url) {
		const response = await supabase
			.from('media_vector')
			.select('*')
			.eq('post_id', post.id)
			.eq('file_url', post.media_url)

		if (response.error) {
			logger.error(ErrorCodes.internal_server_error, response.error)
		} else if (response.data && response.data.length > 0) {
			result = response.data
		}
	} else logger.error(ErrorCodes.parameter_invalid, `Post ${post.id} has no media_url.`)
	return result
}