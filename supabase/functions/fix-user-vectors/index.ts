import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { compareAndExtractSameVectors } from '../utils/functions/compare-vectors.ts'
import { fixProfilePicOriginalVectors, fixProfilePicVectors } from './utils/fix-profile-pic-vectors.ts'
import { getUserVectors } from './utils/get-user-vectors.ts'
import { createVectorsFromUrl } from '../utils/functions/create-vectors-from-url.ts'

const DIHEDRAL_AMOUNT = Number(Deno.env.get('PDQHASH_DIHEDRAL_AMOUNT')) || 8

interface FixUserVectorsRequest {
	user: UserRecord
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `fix-users-vectors` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		const { user } = await req.json() as FixUserVectorsRequest
		logger.debug({ id: user.id, profile_pic: user.profile_pic, original: user.profile_pic_original })

		/** If profile_pic && original is the same or null */
		if (
			user.profile_pic &&
			user.profile_pic !== '' &&
			(user.profile_pic_original === null || user.profile_pic_original === user.profile_pic)
		) {
			const vectors = await getUserVectors({ user, supabase: supabaseService, logger })
			if (vectors.length === DIHEDRAL_AMOUNT) {
				await fixProfilePicVectors({ user, vectors, supabase: supabaseService, logger })
			}
			else if (vectors.length > DIHEDRAL_AMOUNT) {
				/** Generate file vectors */
				const newVectors = await createVectorsFromUrl({
					url: user.profile_pic,
					table: 'user',
					supabase: supabaseService,
					logger,
				})
				logger.debug({ newVectors })

				/** Compare vectors and just keep them the sames */
				const vectorsToFix = compareAndExtractSameVectors({ vectors, newVectors })
				logger.debug({ vectorsToFix })

				/** Fix vectors */
				if (vectorsToFix.length === 0) {
					await fixProfilePicVectors({ user, vectors: vectorsToFix, supabase: supabaseService, logger })
				}else {
					logger.info(`profile_pic from user ${user.id} has no vector to update.`)
				}
			}

			/** less than 8 vectors */
			else if (vectors.length < DIHEDRAL_AMOUNT && vectors.length > 0) {
				return logger.fatalError(ErrorCodes.media_vector_bad_dihedral, `profile_pic from user ${user.id} has less than ${DIHEDRAL_AMOUNT} vectors.`)
			}

			/** No vectors */
			else if (vectors.length === 0) {
				return logger.fatalError(ErrorCodes.media_vector_bad_dihedral, `profile_pic from user ${user.id} has no vectors.`)
			}
		}

		/** If profile_pic && original is different */
		if (
			user.profile_pic_original &&
					user.profile_pic_original !== ''
					&& user.profile_pic_original !== user.profile_pic
		) {
			const vectors = await getUserVectors({ user, supabase: supabaseService, logger })

			if (vectors.length === DIHEDRAL_AMOUNT) {
				await fixProfilePicOriginalVectors({ user, vectors, supabase: supabaseService, logger })
			}
			else if (vectors.length > DIHEDRAL_AMOUNT) {
				/** Generate file vectors */
				const newVectors = await createVectorsFromUrl({
					url: user.profile_pic_original,
					table: 'user',
					supabase: supabaseService,
					logger,
				})

				/** Compare vectors and just keep them the sames */
				const vectorsToFix = compareAndExtractSameVectors({ vectors, newVectors })

				/** Fix vectors */
				if (vectorsToFix.length === 0) {
					await fixProfilePicOriginalVectors({ user, vectors: vectorsToFix, supabase: supabaseService, logger })
				} else {
					logger.info(`profile_pic_original from user ${user.id} has no vector to update.`)
				}
			}

			/** less than 8 vectors */
			else if (vectors.length < DIHEDRAL_AMOUNT && vectors.length > 0) {
				return logger.fatalError(ErrorCodes.media_vector_bad_dihedral, `profile_pic_original from user ${user.id} has less than ${DIHEDRAL_AMOUNT} vectors.`)
			}

			/** No vectors */
			else if (vectors.length === 0) {
				return logger.fatalError(ErrorCodes.media_vector_bad_dihedral, `profile_pic_original from user ${user.id} has no vectors.`)
			}
		}

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})