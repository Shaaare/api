import { createUserClient } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { Logger } from '../utils/error/logger.ts'
import { deleteImage } from '../utils/functions/delete-image.ts'
import { deletePostVectors } from '../utils/functions/delete-vectors.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'

/** @dev !!! Don't deploy !!! Use for local dev only */
Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `_delete-post` EF')
	const { id } = await req.json()

	if (!id) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing id.')

	const supabase = createUserClient(req)
	if (!supabase)  return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Supabase client not started.')

	const auth = await supabase.auth.getUser()
	if (auth.error) return logger.fatalError(ErrorCodes.auth_not_authenticated, auth.error)
	if (!auth) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'User not found.')

	/** Post */
	const postResponse = await supabase
		.from('post')
		.select('*')
		.eq('id', id)
	if(postResponse.error) return logger.fatalError(ErrorCodes.post_not_found, postResponse.error)
	const post = postResponse.data[0]
	if (!post) return logger.fatalError(ErrorCodes.post_not_found, 'Post not found.')
	logger.debug({ post })

	/** Path */
	const url = post.media_url
	if (!url) return logger.fatalError(ErrorCodes.bad_request, `Missing media_url in post ${id}`)
	const path = retrieveMediaPath(url, 'post')
	if (!path || path === '') return logger.fatalError(ErrorCodes.bad_request, `Path not found from ${url}`)
	logger.debug({ path })

	/** Delete post */
	const deleteResponse = await supabase
		.from('post')
		.delete()
		.eq('id', id)
		.select()
	if (deleteResponse.error) return logger.fatalError(ErrorCodes.db_delete_failed, deleteResponse.error)
	const postDeleted = deleteResponse.data[0]
	logger.debug(postDeleted)
	if (!postDeleted) return logger.fatalError(ErrorCodes.db_delete_failed, `Post ${id} not deleted.`)

	/** Delete vectors */
	const isVectorsDeleted = await deletePostVectors({ postId: id, path, supabase, logger })
	if (!isVectorsDeleted) logger.error(ErrorCodes.media_vector_not_found, `No vector of post ${id} could be deleted.`)

	/** Delete file */
	const isDeleted = await deleteImage({ url: path, type: 'post', supabase, logger })
	if (!isDeleted) logger.error(ErrorCodes.storage_error, `Media ${path} not deleted.`)

	logger.success(`Post ${id} deleted.`)
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
