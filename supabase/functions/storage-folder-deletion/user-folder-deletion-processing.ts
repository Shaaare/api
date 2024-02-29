import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { fileList } from '../utils/functions/retrieve-media-path.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { UpdatePayload } from '../utils/types/trigger-payload-types.ts'

const isProcessable = (data: UpdatePayload<UserRecord>) => {
	let isProcessing = true
	const { type, table, record, old_record } = data
	const NEW_USER = record
	const OLD_USER = old_record

	const anonymizedValue = `${NEW_USER.id}_deleted`

	/** User entry is anonymized, not deleted. */
	if (table !== 'user') isProcessing = false
	else if (type !== 'UPDATE') isProcessing = false
	
	/** Check NEW_USER data */
	else if (NEW_USER.birthdate) isProcessing = false
	else if (NEW_USER.display_name) isProcessing = false
	else if (NEW_USER.email) isProcessing = false
	else if (NEW_USER.full_name) isProcessing = false
	else if (NEW_USER.mobile_phone !== anonymizedValue) isProcessing = false
	else if (NEW_USER.presentation) isProcessing = false
	else if (NEW_USER.profile_pic) isProcessing = false
	else if (NEW_USER.profile_pic_original) isProcessing = false
	else if (NEW_USER.username !== anonymizedValue) isProcessing = false
	
	/** Check OLD_USER data */
	else if (OLD_USER.mobile_phone === anonymizedValue) isProcessing = false
	else if (OLD_USER.username === anonymizedValue) isProcessing = false

	return isProcessing
}

export const userFolderDeletionProcessing = async (data: UpdatePayload<UserRecord>, logger: Logger) => {
	if (!isProcessable(data)) return logger.fatalWarn(ErrorCodes.bad_request, 'Cannot start user folder deletion.')
	const { table, old_record } = data
	const OLD_USER = old_record
	logger.debug({
		user_id: OLD_USER.id,
		profile_pic: OLD_USER.profile_pic,
		profile_pic_original: OLD_USER.profile_pic_original,
	})

	/** Delete user folder from global storage */
	const files = OLD_USER.profile_pic ? await fileList(OLD_USER.profile_pic, table, supabaseService) : undefined
	logger.debug({ files })
	if (!files || files.length === 0) return logger.fatalWarn(ErrorCodes.storage_file_not_found, `Profile picture file(s) not found for user ${OLD_USER.id}.`)

	// deno-lint-ignore no-explicit-any
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const promises: Promise<any>[] = []
	for (const file of files) {
		const p = supabaseService.storage.from('global').remove([file])
		promises.push(p)
	}
	const results = await Promise.allSettled(promises)
	if (results) results.forEach((result) => {
		if (result) logger.debug(result)
	})

	logger.success(`User ${OLD_USER.id}: folder deletion finished.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}