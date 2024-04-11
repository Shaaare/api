import { createUserClient, supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'

/** @dev !!! Don't deploy !!! Use for local dev only */
Deno.serve(async (req) => {
	console.log('Start `_delete-post` EF')
	const { id } = await req.json()

	if (!id) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing id.')

	const supabase = createUserClient(req)
	if (!supabase) throw new Error('Supabase client not started.')

	const auth = await supabase.auth.getUser()
	if (auth.error) {
		console.error(auth.error)
		throw new Error(auth.error.message)
	}
	if (!auth) throw new Error('User not found.')

	/** Post */
	const postResponse = await supabase
		.from('post')
		.select('*')
		.eq('id', id)
	if(postResponse.error) {
		console.error(postResponse.error)
		throw new Error(postResponse.error.message)
	}
	const post = postResponse.data[0]
	if (!post) throw new Error('Post not found.')
	console.info({ post })

	/** Path */
	const url = post.media_url
	if (!url) throw new Error(`Missing media_url in post ${id}`)
	const path = retrieveMediaPath(url, 'post')
	if (!path || path === '') throw new Error(`Path not found from ${url}`)
	console.info({ path })

	/** Delete post */
	const deleteResponse = await supabase
		.from('post')
		.delete()
		.eq('id', id)
		.select()
	if (deleteResponse.error) {
		console.error(deleteResponse.error)
		throw new Error(deleteResponse.error.message)
	}
	const postDeleted = deleteResponse.data[0]
	console.log(postDeleted)
	if (!postDeleted) throw new Error(`Post ${id} not deleted.`)
	console.info(`Post ${id} deleted.`)

	/** Delete file */
	const deletedMedia = await supabaseService
		.storage
		.from('global')
		.remove([path])
	if(deletedMedia.error) {
		console.error(deletedMedia.error)
		throw new Error(`Media deletion of post ${id} has failed.`)
	}
	console.info(`Media ${deletedMedia.data[0].name} of ${deletedMedia.data[0].owner} has been deleted.`)

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
