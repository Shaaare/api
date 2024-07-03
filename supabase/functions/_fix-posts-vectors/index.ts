import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { PostRecord } from '../utils/types/common-types.ts'

const limit = 10
let offset = 1

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `fix-posts-vectors` EF')

	let skipped = 0
	let errors = 0
	let success = 0

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		const fixPostsVectors = async () => {
			let posts: PostRecord[] = []

			/** get first posts */
			const response = await supabaseService
				.from('post')
				.select('*')
				.limit(limit)
				.gte('id', offset)
				.order('id', { ascending: true })

			if (response && response.error) {
				return logger.fatalError(ErrorCodes.post_not_found, response.error)
			} else if (!response || !response.data || response.data.length === 0) {
				return logger.fatalError(ErrorCodes.post_not_found)
			} else if (response && response.data) {
				posts = response.data
			}

			do {
				for (const post of posts) {
					logger.info({ id: post.id, media_url: post.media_url })

					/** If media_url */
					if (post.media_url &&	post.media_url !== '') {
						const response = await supabaseService
							.functions
							.invoke(
								'fix-post-vectors',
								{ body: { post } },
							)
						logger.debug({ response })
						if (response && response.data) {
							const { error } = response.data
							if (error) {
								errors++
								logger.error(ErrorCodes.media_vector_update_failed, error)
							} else {
								success++
								logger.success(`Post ${post.id} vectors fixed.`)
							}
						} else {
							errors++
							logger.error(ErrorCodes.media_vector_update_failed, `Fix post ${post.id} vectors failed.`)
						}
					} else {
						skipped++
						logger.debug(`Post ${post.id} has no media_url.`)
					}

				}

				offset = posts[posts.length - 1].id
				logger.debug({ offset })

				/** get next posts */
				const { data: newUsers } = await supabaseService
					.from('post')
					.select('*')
					.limit(limit)
					.gt('id', offset)
					.order('id', { ascending: true })
				if (newUsers) {
					posts = newUsers
				}
			} while (posts.length > 0)

			logger.success({ skipped, errors, success })
		}

		/** Async execution */
		fixPostsVectors()
			.then(() => logger.success('End `fix-posts-vectors` EF'))
			.catch((e) => logger.fatalError(ErrorCodes.internal_server_error, e))

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})