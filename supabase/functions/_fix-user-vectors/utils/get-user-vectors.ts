import { SupabaseClient } from 'npm:@supabase/supabase-js@2.48.1'
import { ErrorCodes } from '../../utils/error/codes.error.ts'
import { Logger } from '../../utils/error/logger.ts'
import { UserRecord, VectorRecord } from '../../utils/types/common-types.ts'
import { Database } from '../../utils/database/types/database.types.ts'

type GetUserVectorsParams = {
  user: UserRecord
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const getUserVectors = async ({ user, supabase, logger }: GetUserVectorsParams): Promise<VectorRecord[]> => {
	let result: VectorRecord[] = []
	const response = await supabase
		.from('media_vector')
		.select('*')
		.eq('user_id', user.id)
		.is('file_url', null)

	if (response.error) {
		logger.error(ErrorCodes.internal_server_error, response.error)
	} else if (response.data && response.data.length > 0) {
		result = response.data
	}
	return result
}

export const getUserProfilePicFixedVectors = async ({ user, supabase, logger }: GetUserVectorsParams): Promise<VectorRecord[]> => {
	let result: VectorRecord[] = []
	if (user.profile_pic) {
		const response = await supabase
			.from('media_vector')
			.select('*')
			.eq('user_id', user.id)
			.eq('file_url', user.profile_pic)

		if (response.error) {
			logger.error(ErrorCodes.internal_server_error, response.error)
		} else if (response.data && response.data.length > 0) {
			result = response.data
		}
	}
	return result
}

export const getUserProfilePicOriginalFixedVectors = async ({ user, supabase, logger }: GetUserVectorsParams): Promise<VectorRecord[]> => {
	let result: VectorRecord[] = []
	if (user.profile_pic_original) {
		const response = await supabase
			.from('media_vector')
			.select('*')
			.eq('user_id', user.id)
			.eq('file_url', user.profile_pic_original)

		if (response.error) {
			logger.error(ErrorCodes.internal_server_error, response.error)
		} else if (response.data && response.data.length > 0) {
			result = response.data
		}
	}
	return result
}