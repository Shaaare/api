import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { PostRecord } from '../utils/types/common-types.ts'

const limit = 10
let offset = 0

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `fix-posts-vectors` EF')

	let processed = 0
	let skepped = 0

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		let posts: PostRecord[] = []

		/** get first users */
		const response = await supabaseService
			.from('post')
			.select('*')
			.limit(limit)
			.gt('id', offset)
			.order('id', { ascending: true })

		if (response.error) {
			return logger.fatalError(ErrorCodes.post_not_found, response.error)
		} else if (!response.data || response.data.length === 0) {
			return logger.fatalError(ErrorCodes.post_not_found)
		} else {
			posts = response.data
		}

		do {
			for (const post of posts) {
				logger.debug({ id: post.id, media_url: post.media_url })

				/** If media_url */
				if (post.media_url &&	post.media_url !== '') {
					const response = await supabaseService
						.functions
						.invoke(
							'fix-post-vectors',
							{ body: { post } },
						)
					logger.debug({ response })
					processed++
				} else {
					skepped++
					logger.debug(`Post ${post.id} has no media_url.`)
				}

			}

			offset = posts[posts.length - 1].id
			logger.debug({ offset })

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

		logger.debug(`Skepped: ${skepped}`)
		logger.success(`Processed: ${processed}`)

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})