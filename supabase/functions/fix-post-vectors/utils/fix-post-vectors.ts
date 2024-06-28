import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../../utils/database/types/database.types.ts'
import { ErrorCodes } from '../../utils/error/codes.error.ts'
import { Logger } from '../../utils/error/logger.ts'
import { PostRecord, VectorRecord } from '../../utils/types/common-types.ts'

type FixPostVectorsParams = {
  post: PostRecord
  vectors: VectorRecord[]
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const fixPostVectors = async ({ post, vectors, supabase, logger }: FixPostVectorsParams) => {
	if (post.media_url && post.media_url !== '') {
		const idList: number[] = []
		for (const vector of vectors) {
			const { data, error } = await supabase
				.from('media_vector')
				.update({
					file_url: post.media_url,
					notes: null,
				})
				.eq('id', vector.id)
				.select()

			if (error) {
				logger.error(ErrorCodes.media_vector_update_failed, error)
				logger.error(ErrorCodes.media_vector_update_failed, `file_url from vector ${vector.id} not updated.`)
			}
			else if (!data || data.length === 0) {
				logger.error(ErrorCodes.media_vector_not_found, `file_url from vector ${vector.id} not updated.`)
			}
			else {
				for (const media_vector of data) {
					idList.push(media_vector.id)
				}
			}
		}
		if (idList.length > 0) logger.success(`Vector(s) ${idList.toString()} updated file_url with: ${post.media_url}`)
	}
}