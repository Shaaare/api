import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { UserRecord } from '../utils/types/common-types.ts'

const limit = 10
let offset = 1

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `fix-users-vectors` EF')

	let skipped = 0
	let errors = 0
	let success = 0

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		const fixUsersVectors = async () => {
			let users: UserRecord[] = []

			/** get first users */
			const response = await supabaseService
				.from('user')
				.select('*')
				.limit(limit)
				.gte('id', offset)
				.order('id', { ascending: true })

			if (response && response.error) {
				return logger.fatalError(ErrorCodes.user_not_found, response.error)
			} else if (!response || !response.data || response.data.length === 0) {
				return logger.fatalError(ErrorCodes.user_not_found)
			} else if (response && response.data) {
				users = response.data
			}

			do {
				for (const user of users) {
					logger.info({ id: user.id, profile_pic: user.profile_pic, original: user.profile_pic_original })

					/** If profile_pic || profile_pic_original */
					if ((user.profile_pic &&	user.profile_pic !== '') || (user.profile_pic_original && user.profile_pic_original !== '')) {
						const response = await supabaseService
							.functions
							.invoke(
								'fix-user-vectors',
								{ body: { user } },
							)
						logger.debug({ response })
						if (response && response.data) {
							const { error } = response.data
							if (error) {
								errors++
								logger.error(ErrorCodes.media_vector_update_failed, error)
							} else {
								logger.success(`User ${user.id} vectors fixed.`)
								success++
							}
						} else {
							errors++
							logger.error(ErrorCodes.media_vector_update_failed, `Fix user ${user.id} vectors failed.`)
						}
					} else {
						logger.debug(`User ${user.id} skipped.`)
						if (!user.profile_pic || user.profile_pic === '') logger.warn(ErrorCodes.profile_pic_not_found, `User ${user.id} has no profile_pic.`)
						if (!user.profile_pic_original || user.profile_pic_original === '') logger.warn(ErrorCodes.profile_pic_original_not_found, `User ${user.id} has no profile_pic_original.`)
						skipped++
					}
				}

				offset = users[users.length - 1].id
				logger.debug({ offset })

				/** get next users */
				const { data: newUsers } = await supabaseService
					.from('user')
					.select('*')
					.limit(limit)
					.gt('id', offset)
					.order('id', { ascending: true })
				if (newUsers) {
					users = newUsers
				}
			} while (users.length > 0)

			logger.success({ skipped, errors, success })
		}

		/** Async execution */
		fixUsersVectors()
			.then()
			.catch((e) => logger.fatalError(ErrorCodes.internal_server_error, e))

		return new Response(
			JSON.stringify('ok'),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})