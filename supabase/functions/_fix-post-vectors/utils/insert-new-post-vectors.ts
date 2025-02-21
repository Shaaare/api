import { SupabaseClient } from 'npm:@supabase/supabase-js@2.48.1'
import { ErrorCodes } from '../../utils/error/codes.error.ts'
import { Database } from '../../utils/database/types/database.types.ts'
import { PostRecord } from '../../utils/types/common-types.ts'
import { Logger } from '../../utils/error/logger.ts'

type InsertNewVectorsParams = {
  post: PostRecord
  newVectors: number[][]
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const insertNewPostVectors = async ({ post, newVectors, supabase, logger }: InsertNewVectorsParams) => {
	const { data, error } = await supabase
		.from('media_vector')
		.insert(newVectors.map(vector => ({
			post_id: post.id,
			vector: JSON.stringify(vector),
			file_url: post.media_url,
		})))
		.select()
	if (error) {
		logger.error(ErrorCodes.media_vector_insert_failed, error)
	}
	return data
}
