import { v4 } from 'npm:uuid@9.0.1'
import { createUserClient } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { Logger } from '../utils/error/logger.ts'

/** @dev !!! Don't deploy !!! Use for local dev only */
Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `_create-post` EF')

	const { url } = await req.json()

	if (!url) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing url.')

	const supabase = createUserClient(req)
	if (!supabase) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Supabase client not started.')

	const auth = await supabase.auth.getUser()
	if (auth.error) return logger.fatalError(ErrorCodes.auth_not_authenticated, auth.error)
	if (!auth) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'User not found.')

	const userResponse = await supabase
		.from('user')
		.select('*')
		.eq('auth_id',auth.data.user.id)
	if(userResponse.error) return logger.fatalError(ErrorCodes.user_not_found, userResponse.error)
	const user = userResponse.data[0]
	if (!user) return logger.fatalError(ErrorCodes.user_not_found, 'User not found.')

	const newPostResponse = await supabase.from('post')
		.insert({
			user_id: user.id,
		})
		.select()
	if (newPostResponse.error) return logger.fatalError(ErrorCodes.db_update_failed, newPostResponse.error)
	const post = newPostResponse.data[0]
	if (!post) return logger.fatalError(ErrorCodes.db_update_failed, 'Post not created.')
	if (post) logger.info(`Post ${post.id} created.`)


	/** Url to buffer */
	const res = await fetch(url)
	const buffer = await res.arrayBuffer()

	/** Buffer to global bucket from supabase storage */
	const fileName = `${v4()}.jpg`
	const storageResponse = await supabase
		.storage
		.from('global')
		.upload(`post/${post.id}/photos/${fileName}`, buffer, {
			cacheControl: '3600',
			contentType: 'image/jpeg',
		})
	if (storageResponse.error) return logger.fatalError(ErrorCodes.storage_error, storageResponse.error.message)
	if (!storageResponse.data) return logger.fatalError(ErrorCodes.storage_error, 'Storage response data is undefined.')
	if (storageResponse.data) logger.info(`Media ${storageResponse.data.path} uploaded.`)

	/** Media public url */
	const media_url = `http://host.docker.internal:54321/storage/v1/object/public/global/${storageResponse.data.path}`

	/** Update the post with new url from path picture */
	const updatePostResponse = await supabase.from('post')
		.update({ media_url })
		.eq('id', newPostResponse.data[0].id)
		.select()
		.single()
	if (!updatePostResponse.data) return logger.fatalError(ErrorCodes.db_update_failed, 'Post not updated.')
	if (updatePostResponse.data) logger.info(`Post ${updatePostResponse.data.id} updated.`)

	return new Response(
		JSON.stringify(updatePostResponse.data),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
