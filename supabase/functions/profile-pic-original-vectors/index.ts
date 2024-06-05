import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { UserRecord } from '../utils/types/common-types.ts'

interface ProfilePicOriginalVectorsRequest {
	type: 'UPDATE'
	table: 'user'
	record: UserRecord
	schema: 'public'
	old_record: UserRecord
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `profile-pic-original-vectors` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		const { type, table, record, old_record, schema } = await req.json() as ProfilePicOriginalVectorsRequest

		if (type !== 'UPDATE') return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid type.')
		if (table !== 'user') return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid table.')
		if (schema !== 'public') return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid schema.')

		if (old_record.profile_pic_original === record.profile_pic_original) return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Profile picture not changed.')
		if (!record.profile_pic_original || record.profile_pic_original === '') return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Profile picture original not found.')
		if (record.profile_pic !== record.profile_pic_original) return logger.fatalWarn(ErrorCodes.parameter_invalid, 'profile_pic_original not equal profile_pic.')

		const { data, error } = await supabaseService
			.from('media_vector')
			.update({ notes: 'profile_pic_original' })
			.eq('media_url', record.profile_pic_original)
			.eq('user_id', record.id)
			.select('*')
		logger.debug({ data })
		if (error) return logger.fatalError(ErrorCodes.media_vector_update_failed, error)
		logger.success(`${data.length} vectors marked "profile_pic_original" for user ${record.id}.`)

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
