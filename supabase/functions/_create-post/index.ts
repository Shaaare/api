import { v4 } from 'npm:uuid'
import { createUserClient } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'

console.log('Start `_create-post` EF')

/** @dev !!! Don't deploy !!! Use for local dev only */
Deno.serve(async (req) => {
	const { url } = await req.json()

	if (!url) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing url.', 400)

	const supabase = createUserClient(req)
	if (!supabase) throw new Error('Supabase client not started.')

	const auth = await supabase.auth.getUser()
	if (auth.error) {
		console.error(auth.error)
		throw new Error(auth.error.message)
	}
	if (!auth) throw new Error('User not found.')

	const userResponse = await supabase
		.from('user')
		.select('*')
		.eq('auth_id',auth.data.user.id)
	if(userResponse.error) {
		console.error(userResponse.error)
		throw new Error(userResponse.error.message)
	}
	const user = userResponse.data[0]
	if (!user) throw new Error('User not found.')

	const newPostResponse = await supabase.from('post')
		.insert({
			user_id: user.id
		})
		.select()
	if (newPostResponse.error) {
		console.error(newPostResponse.error)
		throw new Error(newPostResponse.error.message)
	}
	const post = newPostResponse.data[0]
	if (!post) throw new Error('Post not created.')
	if (post) console.info(`Post ${post.id} created.`)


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
	if (storageResponse.error) throw new Error(storageResponse.error.message)
	if (!storageResponse.data) throw new Error('Storage response data is undefined.')
	if (storageResponse.data) console.info(`Media ${storageResponse.data.path} uploaded.`)

	/** Media public url */
	const media_url = `http://127.0.0.1:54321/storage/v1/object/public/global/${storageResponse.data.path}`

	/** Update the post with new url from path picture */
	const updatePostResponse = await supabase.from('post')
		.update({ media_url })
		.eq('id', newPostResponse.data[0].id)
		.select()
		.single()
	if (!updatePostResponse.data) throw new Error('Post not updated.')
	if (updatePostResponse.data) console.info(`Post ${updatePostResponse.data.id} updated.`)

	return new Response(
		JSON.stringify(updatePostResponse.data),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
