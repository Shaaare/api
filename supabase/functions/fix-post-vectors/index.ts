import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { compareAndExtractSameVectors } from '../utils/functions/compare-vectors.ts'
import { createVectorsFromUrl } from '../utils/functions/create-vectors-from-url.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { PostRecord } from '../utils/types/common-types.ts'
import { fixPostVectors } from './utils/fix-post-vectors.ts'
import { getPostVectors } from './utils/get-post-vectors.ts'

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
			const vectors = await getPostVectors({ post, supabase: supabaseService, logger })
			logger.debug({ vectors_length: vectors.length })

			/** 8 vectors */
			if (vectors.length === DIHEDRAL_AMOUNT) {
				await fixPostVectors({ post, vectors, supabase: supabaseService, logger })
			}

			/** more than 8 vectors */
			else if (vectors.length > DIHEDRAL_AMOUNT) {
				/** Generate file vectors */
				const newVectors = await createVectorsFromUrl({
					url: post.media_url,
					table: 'post',
					supabase: supabaseService,
					logger,
				})
				logger.debug({ newVectors })

				/** Compare vectors and just keep them the sames */
				const vectorsToFix = compareAndExtractSameVectors({ vectors, newVectors })
				logger.debug({ vectorsToFix })

				/** Fix vectors */
				if (vectorsToFix.length === 0) {
					await fixPostVectors({ post, vectors: vectorsToFix, supabase: supabaseService, logger })
				} else {
					logger.info(`media_url from post ${post.id} has no vector to update.`)
				}
			}

			/** less than 8 vectors */
			else if (vectors.length < DIHEDRAL_AMOUNT && vectors.length > 0) {
				return logger.fatalError(ErrorCodes.media_vector_bad_dihedral, `media_url from post ${post.id} has less than ${DIHEDRAL_AMOUNT} vectors.`)
			}

			/** No vectors */
			else if (vectors.length === 0) {
				logger.info(`media_url from post ${post.id} has no vectors to update.`)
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