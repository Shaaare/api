import { SupabaseClient } from 'npm:@supabase/supabase-js@2.48.1'
import { ErrorCodes } from '../../utils/error/codes.error.ts'
import { Database } from '../../utils/database/types/database.types.ts'
import { UserRecord } from '../../utils/types/common-types.ts'
import { Logger } from '../../utils/error/logger.ts'

type InsertNewVectorsParams = {
  user: UserRecord
  newVectors: number[][]
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const insertNewProfilePicVectors = async ({ user, newVectors, supabase, logger }: InsertNewVectorsParams) => {
	const { data, error } = await supabase
		.from('media_vector')
		.insert(newVectors.map(vector => ({
			user_id: user.id,
			vector: JSON.stringify(vector),
			file_url: user.profile_pic,
		})))
		.select()
	if (error) {
		logger.error(ErrorCodes.media_vector_insert_failed, error)
	}
	return data
}

export const insertNewProfilePicOriginalVectors = async ({ user, newVectors, supabase, logger }: InsertNewVectorsParams) => {
	const { data, error } = await supabase
		.from('media_vector')
		.insert(newVectors.map(vector => ({
			user_id: user.id,
			vector: JSON.stringify(vector),
			file_url: user.profile_pic_original,
			notes: 'profile_pic_original',
		})))
		.select()
	if (error) {
		logger.error(ErrorCodes.media_vector_insert_failed, error)
	}
	return data
}