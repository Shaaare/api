import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { compareAndExtractSameVectors } from '../utils/functions/compare-vectors.ts'
import { fixProfilePicOriginalVectors, fixProfilePicVectors } from './utils/fix-profile-pic-vectors.ts'
import { getUserVectors } from './utils/get-user-vectors.ts'
import { insertNewProfilePicVectors } from './utils/insert-new-profile-pic-vectors.ts'
import { insertNewProfilePicOriginalVectors } from './utils/insert-new-profile-pic-vectors.ts'
import { getUserProfilePicFixedVectors } from './utils/get-user-vectors.ts'
import { getUserProfilePicOriginalFixedVectors } from './utils/get-user-vectors.ts'
import { generateVectors } from '../utils/functions/generate-vectors.ts'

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

		/** Fix profile_pic */
		if (
			user.profile_pic &&
			user.profile_pic !== '' &&
			user.profile_pic !== user.profile_pic_original
		) {
			const alreadyFixed = await getUserProfilePicFixedVectors({ user, supabase: supabaseService, logger })
			if (!alreadyFixed || alreadyFixed.length < DIHEDRAL_AMOUNT) {

				const vectors = await getUserVectors({ user, supabase: supabaseService, logger })
				if (vectors.length >= DIHEDRAL_AMOUNT) {
					/** Generate vectors */
					let newVectors: number[][] = []
					try {
						newVectors = await generateVectors({ url: user.profile_pic, table: 'user' })
					} catch (e) {
						return logger.fatalError(ErrorCodes.media_vector_update_failed, e as Error)
					}

					if (newVectors.length === DIHEDRAL_AMOUNT) {
					/** Compare vectors and just keep them the sames */
						const vectorsToFix = compareAndExtractSameVectors({ vectors, newVectors })
						logger.debug(`${vectorsToFix.length} vectors to fix: ${vectorsToFix.map(v => v.id).join(',').toString()}`)

						/** Fix vectors */
						if (vectorsToFix.length > 0) {
							await fixProfilePicVectors({ user, vectors: vectorsToFix, supabase: supabaseService, logger })
						}
						/** Fix if old vectors no match with new vectors */
						else {
							const vectorsInserted = await insertNewProfilePicVectors({ user, newVectors, supabase: supabaseService, logger })
							logger.debug({ vectorsInserted })
							if (vectorsInserted.length === DIHEDRAL_AMOUNT) {
								logger.success(`profile_pic from user ${user.id} has been fixed.`)
							} else {
								logger.error(ErrorCodes.media_vector_insert_failed, `profile_pic from user ${user.id} has not been fixed.`)
							}
						}
					} else {
						logger.info(`profile_pic from user ${user.id} has no vector to update.`)
					}
				}

				/** less than 8 vectors */
				else if (vectors.length < DIHEDRAL_AMOUNT && vectors.length > 0) {
					return logger.fatalError(ErrorCodes.media_vector_bad_dihedral, `profile_pic from user ${user.id} has less than ${DIHEDRAL_AMOUNT} vectors.`)
				}

				/** No vectors */
				else if (vectors.length === 0) {
					/** Generate vectors */
					let newVectors: number[][] = []
					try {
						newVectors = await generateVectors({ url: user.profile_pic, table: 'user' })
					} catch (e) {
						return logger.fatalError(ErrorCodes.media_vector_update_failed, e as Error)
					}

					if (newVectors && newVectors.length > 0) {
						/** Insert new vectors */
						const vectorsInserted = await insertNewProfilePicVectors({ user, newVectors, supabase: supabaseService, logger })
						logger.debug({ vectorsInserted })
						if (vectorsInserted && vectorsInserted.length === DIHEDRAL_AMOUNT) {
							logger.success(`profile_pic from user ${user.id} has been fixed.`)
						} else {
							logger.error(ErrorCodes.media_vector_insert_failed, `profile_pic from user ${user.id} has not been fixed.`)
						}
					} else {
						logger.info(`profile_pic from user ${user.id} has no vectors to update.`)
					}
				}
			} else {
				logger.info(`profile_pic from user ${user.id} has already been fixed.`)
			}
		}

		/** Fix profile_pic_original */
		if (user.profile_pic_original && user.profile_pic_original !== '') {
			const alreadyFixed = await getUserProfilePicOriginalFixedVectors({ user, supabase: supabaseService, logger })
			if (!alreadyFixed || alreadyFixed.length < DIHEDRAL_AMOUNT) {

				const vectors = await getUserVectors({ user, supabase: supabaseService, logger })
				if (vectors.length >= DIHEDRAL_AMOUNT) {
					/** Generate file vectors */
					let newVectors: number[][] = []
					try {
						newVectors = await generateVectors({ url: user.profile_pic_original, table: 'user' })
					} catch (e) {
						return logger.fatalError(ErrorCodes.media_vector_update_failed, e as Error)
					}

					if (newVectors.length === DIHEDRAL_AMOUNT) {
					/** Compare vectors and just keep them the sames */
						const vectorsToFix = compareAndExtractSameVectors({ vectors, newVectors })
						logger.debug({ vectorsToFix })

						/** Fix vectors */
						if (vectorsToFix.length > 0) {
							await fixProfilePicOriginalVectors({ user, vectors: vectorsToFix, supabase: supabaseService, logger })
						}
						/** Fix if old vectors no match with new vectors */
						else {
							const originalVectorsInserted = await insertNewProfilePicOriginalVectors({ user, newVectors, supabase: supabaseService, logger })
							logger.debug({ originalVectorsInserted })
							if (originalVectorsInserted.length === DIHEDRAL_AMOUNT) {
								logger.success(`profile_pic_original from user ${user.id} has been fixed.`)
							} else {
								return logger.fatalError(ErrorCodes.media_vector_insert_failed, `profile_pic_original from user ${user.id} has not been fixed.`)
							}
						}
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
					/** Generate file vectors */
					let newVectors: number[][] = []
					try {
						newVectors = await generateVectors({ url: user.profile_pic_original, table: 'user' })
					} catch (e) {
						return logger.fatalError(ErrorCodes.media_vector_update_failed, e as Error)
					}

					if (newVectors && newVectors.length > 0) {
						/** Insert new vectors */
						const vectorsInserted = await insertNewProfilePicOriginalVectors({ user, newVectors, supabase: supabaseService, logger })
						logger.debug({ vectorsInserted })
						if (vectorsInserted && vectorsInserted.length === DIHEDRAL_AMOUNT) {
							logger.success(`profile_pic_original from user ${user.id} has been fixed.`)
						} else {
							return logger.fatalError(ErrorCodes.media_vector_insert_failed, `profile_pic_original from user ${user.id} has not been fixed.`)
						}
					} else {
						logger.info(`profile_pic_original from user ${user.id} has no vectors to update.`)
					}
				}
			} else {
				logger.info(`profile_pic_original from user ${user.id} has already been fixed.`)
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