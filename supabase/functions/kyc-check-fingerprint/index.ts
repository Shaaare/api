import { VerifyDocumentSessionResponse } from '../kyc-verification-session/stripe.ts'
import { verifyDocumentSession } from '../kyc-verification-session/stripe.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { UserRecord } from '../utils/types/common-types.ts'

const KYC_MAX_POSTS_PER_DAY = parseInt(Deno.env.get('KYC_MAX_POSTS_PER_DAY') || '5')

interface IKycCheckFingerprintRequest {
	type: 'UPDATE'
	table: 'user'
	record: UserRecord
	schema: 'public'
	old_record: null | UserRecord
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `kyc-check-fingerprint` EF')

	try {
		/** Get value from webhook */
		const { type, table, record, old_record, schema } = (await req.json()) as IKycCheckFingerprintRequest

		/** Check type */
		if (!type) {
			return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Missing type.')
		}

		/** Check is valid table */
		if (!table || table !== 'user') {
			return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid table.')
		}

		/** Check records */
		if (!record || !old_record) {
			return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid records.')
		}

		/** Check schema */
		if (!schema || schema !== 'public') {
			return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid schema.')
		}

		/** Check Update DOB / full_name */
		if (record.birthdate === old_record.birthdate && record.full_name === old_record.full_name) {
			return logger.fatalWarn(ErrorCodes.parameter_invalid, 'Invalid parameters.')
		}

		/** Check fullname and dob */
		if (record.birthdate || record.full_name) {
			const kycResponse = await supabaseService.from('kyc').select().eq('user_id', record.id)
			if (kycResponse && kycResponse.error) return logger.fatalError(ErrorCodes.db_select_failed, kycResponse.error)
			if (!kycResponse || !kycResponse.data || kycResponse.data.length === 0) return logger.fatalWarn(ErrorCodes.kyc_not_found, `User ${record.id} do not have kyc entry.`)

			/** IF KYC === bad_user_input */
			const foundedKyc = kycResponse.data[0]
			if (foundedKyc.status === 'bad_user_input') {
				/**  Verify fingerprint */
				let verifyData: VerifyDocumentSessionResponse
				try {
					verifyData = await verifyDocumentSession(record, foundedKyc.session_id, logger)
				} catch (e) {
					return logger.fatalError(ErrorCodes.stripe_verify_document_failed, e)
				}
				const { isUniqueFingerprint, isTrueFullname, isTrueDob, documentFingerprint } = verifyData

				if (isUniqueFingerprint && isTrueFullname && isTrueDob) {
					/** Update KYC status to verified */
					const kycUpdateDbResponse = await supabaseService.from('kyc').update({
						status: 'verified',
						fingerprint: documentFingerprint,
					}).eq('user_id', record.id).select()
					if (!kycUpdateDbResponse) return logger.fatalError(ErrorCodes.db_update_failed, `Failed to update kyc of user ${record.id}.`)
					if (kycUpdateDbResponse.error) return logger.fatalError(ErrorCodes.db_update_failed, kycUpdateDbResponse.error)
					if (!kycUpdateDbResponse.data || kycUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, `Failed to update kyc of user ${record.id}.`)

					/** Update user */
					const userUpdateDbResponse = await supabaseService
						.from('user')
						.update({
							max_posts_per_day: KYC_MAX_POSTS_PER_DAY,
						})
						.eq('id', record.id)
						.select()
					if (userUpdateDbResponse && userUpdateDbResponse.error) return logger.fatalError(ErrorCodes.user_update_failed, userUpdateDbResponse.error)
					if (!userUpdateDbResponse || !userUpdateDbResponse.data || userUpdateDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_update_failed, `Failed to update user ${record.id}.`)
					logger.info(`User ${record.id} max_posts_per_day setted at ${KYC_MAX_POSTS_PER_DAY}.`)
					logger.success(`Successfull update KYC of user ${record.id} with status verified.`)
				} else {
					return logger.fatalWarn(ErrorCodes.kyc_bad_user_input, `User ${record.id} KYC failed to verify fingerprint.`)
				}
			}
		}
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
	return new Response(JSON.stringify('ok'), { headers: { 'Content-Type': 'application/json' } })
})
