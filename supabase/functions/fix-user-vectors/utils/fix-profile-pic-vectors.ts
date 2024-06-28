import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../../utils/database/types/database.types.ts'
import { ErrorCodes } from '../../utils/error/codes.error.ts'
import { Logger } from '../../utils/error/logger.ts'
import { UserRecord, VectorRecord, VectorType } from '../../utils/types/common-types.ts'

type FixProfilePicVectorsParams = { user: UserRecord, vectors: VectorRecord[], supabase: SupabaseClient<Database>, logger: Logger }

export const fixProfilePicVectors = async ({ user, vectors, supabase, logger }: FixProfilePicVectorsParams) => {
	let file_url = user.profile_pic

	/** Vectors type */
	let notes: string | null = null
	if (user.profile_pic === user.profile_pic_original) {
		file_url = user.profile_pic_original
		notes = VectorType.profile_pic_original
	}

	/** Update vectors */
	const idList: number[] = []
	for (const vector of vectors) {
		if (!vector.file_url || vector.file_url === '') {
			const { data, error } = await supabase
				.from('media_vector')
				.update({ file_url, notes })
				.eq('id', vector.id)
				.select()
			logger.debug({ data, error })
			if (error) {
				logger.error(ErrorCodes.media_vector_update_failed, error)
				logger.error(ErrorCodes.media_vector_update_failed, `file_url from vector ${vector.id} not updated.`)
			}
			else if (!data || data.length === 0) {
				logger.error(ErrorCodes.media_vector_not_found, `Vector ${vector.id} not found.`)
			}
			else {
				for (const media_vector of data) {
					idList.push(media_vector.id)
				}
			}
		}
	}
	if (idList.length > 0) logger.success(`Vector(s) ${idList.toString()} updated file_url with: ${file_url}`)
}

export const fixProfilePicOriginalVectors = async ({ user, vectors, supabase, logger }: FixProfilePicVectorsParams) => {
	const file_url = user.profile_pic_original
	const notes: string = VectorType.profile_pic_original

	/** Update vectors */
	const idList: number[] = []
	for (const vector of vectors) {
		if (!vector.file_url || vector.file_url === '') {
			const { data, error } = await supabase
				.from('media_vector')
				.update({ file_url, notes })
				.eq('id', vector.id)
				.select()
			logger.debug({ data, error })
			if (error) {
				logger.error(ErrorCodes.media_vector_update_failed, error)
				logger.error(ErrorCodes.media_vector_update_failed, `file_url from vector ${vector.id} not updated.`)
			}
			else if (!data || data.length === 0) {
				logger.error(ErrorCodes.media_vector_not_found, `Vector ${vector.id} not updated.`)
			}
			else {
				for (const media_vector of data) {
					idList.push(media_vector.id)
				}
			}
		}
	}
	if (idList.length > 0) logger.success(`Vectors ${idList.toString()} updated with file_url: ${file_url}`)
}