import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { compareAndExtractSameVectors } from '../utils/functions/compare-vectors.ts'
import { generateVectors } from '../utils/functions/generate-vectors.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { fixPostVectors } from './utils/fix-post-vectors.ts'
import { getPostFixedVectors, getPostVectors } from './utils/get-post-vectors.ts'
import { insertNewPostVectors } from './utils/insert-new-post-vectors.ts'

const DIHEDRAL_AMOUNT = Number(Deno.env.get('PDQHASH_DIHEDRAL_AMOUNT')) || 8

interface FixPostVectorsRequest {
	post: PostRecord
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `fix-post-vectors` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		const { post } = await req.json() as FixPostVectorsRequest
		logger.debug({ id: post.id, media_url: post.media_url })

		/** If media_url */
		if (post.media_url &&	post.media_url !== '') {
			const alreadyFixed = await getPostFixedVectors({ post, supabase: supabaseService, logger })
			if (!alreadyFixed || alreadyFixed.length < DIHEDRAL_AMOUNT) {

				const vectors = await getPostVectors({ post, supabase: supabaseService, logger })
				logger.debug({ vectors_length: vectors.length })

				if (vectors.length >= DIHEDRAL_AMOUNT) {
					/** Generate file vectors */
					let newVectors: number[][] = []
					try {
						newVectors = await generateVectors({ url: post.media_url, table: 'post' })
					} catch (e) {
						return logger.fatalError(ErrorCodes.media_vector_update_failed, e as Error)
					}
					logger.debug({ newVectors })

					/** Compare vectors and just keep them the sames */
					const vectorsToFix = compareAndExtractSameVectors({ vectors, newVectors })
					logger.debug(`${vectorsToFix.length} vectors to fix: ${vectorsToFix.map(v => v.id).join(',').toString()}`)

					/** Fix vectors */
					if (vectorsToFix && vectorsToFix.length > 0) {
						await fixPostVectors({ post, vectors: vectorsToFix, supabase: supabaseService, logger })
					} else {
						const vectorsInserted = await insertNewPostVectors({ post, newVectors, supabase: supabaseService, logger })
						logger.debug({ vectorsInserted })
						if (vectorsInserted && vectorsInserted.length === DIHEDRAL_AMOUNT) {
							logger.success(`Post ${post.id} has been fixed.`)
						} else {
							return logger.fatalError(ErrorCodes.media_vector_insert_failed, `Post ${post.id} has not been fixed.`)
						}
					}
				}

				/** Less than 8 vectors */
				else if (vectors && vectors.length < DIHEDRAL_AMOUNT && vectors.length > 0) {
					return logger.fatalError(ErrorCodes.media_vector_bad_dihedral, `media_url from post ${post.id} has less than ${DIHEDRAL_AMOUNT} vectors.`)
				}

				/** No vectors */
				else if (!vectors || vectors.length === 0) {
					/** Generate file vectors */
					let newVectors: number[][] = []
					try {
						newVectors = await generateVectors({ url: post.media_url, table: 'post' })
					} catch (e) {
						return logger.fatalError(ErrorCodes.media_vector_update_failed, e as Error)
					}
					logger.debug({ newVectors })

					if (newVectors && newVectors.length > 0) {
						/** Insert new vectors */
						const vectorsInserted = await insertNewPostVectors({ post, newVectors, supabase: supabaseService, logger })
						logger.debug({ vectorsInserted })
						if (vectorsInserted && vectorsInserted.length === DIHEDRAL_AMOUNT) {
							logger.success(`Post ${post.id} has been fixed.`)
						} else {
							return logger.fatalError(ErrorCodes.media_vector_insert_failed, `Post ${post.id} has not been fixed.`)
						}
					} else {
						return logger.fatalError(ErrorCodes.media_vector_update_failed, `Post ${post.id} has no vector to update.`)
					}
				}
			} else {
				logger.info(`Post ${post.id} has already been fixed.`)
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