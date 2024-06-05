import { Logger } from '../utils/error/logger.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createVectors } from './create-vector.ts'
import { PostRecord, UserRecord, VectorInsert } from '../utils/types/common-types.ts'

const DISTANCE_THRESHOLD = parseFloat(Deno.env.get('PDQHASH_DISTANCE_THRESHOLD') || '0.85')
const DIHEDRAL_AMOUNT = Number(Deno.env.get('PDQHASH_DIHEDRAL_AMOUNT')) || 8

export interface CheckIsDuplicateResponse {
	isUnique: boolean
	vectorsId: number[]
}

type CheckIsDuplicateParams = {
	base64: string
	logger: Logger
	post?: PostRecord | null
	user?: UserRecord | null
}

export const checkIsDuplicate = async ({ base64, post, user, logger }: CheckIsDuplicateParams): Promise<CheckIsDuplicateResponse> => {
	const vectorsId: number[] = []
	const isUnique = false

	let fileUrl: string | undefined
	if (post && post.media_url) fileUrl = post.media_url
	else if (user && user.profile_pic) fileUrl = user.profile_pic

	/** Handle vectors creation */
	let vectorsArray: number[][] | undefined
	try { vectorsArray = await createVectors(base64, logger) }
	catch (e) {
		logger.error(ErrorCodes.pdqhash_failed, `AWS Lambda PDQHash has failed with error: ${e.message}`)
		throw new Error('Create vectors from base64 has failed.')
	}

	try {
		if (vectorsArray.length === DIHEDRAL_AMOUNT) {

			/** Check if the vector of original image is already in the database */
			if(user && user.id){
				// TODO: est ce que vérifier 1 seule vecteur est sufisant ?
				// je pense que c'est de là que les posts en doublon peuvent passer
				const foundedVector = await supabaseService
					.from('media_vector')
					.select()
					.eq('vector', JSON.stringify(vectorsArray[0]))
				if(foundedVector.error) logger.error(ErrorCodes.db_select_failed, foundedVector.error.message)
				if(foundedVector.data && foundedVector.data.length > 0 && foundedVector.data[0].user_id === user.id){
					logger.info(`Profile picture of user ${user.id} already exists in database. User ${user.id} is already the owner.`)
					return { isUnique: true, vectorsId: [] }
				}
			}

			/** Insert the vector in the database */
			const vectors: VectorInsert[] = []
			for (let i = 0; i < vectorsArray.length; i++) {
				const vector = vectorsArray[i]
				vectors.push({
					vector: JSON.stringify(vector),
					post_id: (post && post.id) ? post.id : null,
					user_id: (user && user.id) ? user.id : null,
					file_url: fileUrl,
					notes: (user && user.profile_pic_original === fileUrl) ? 'profile_pic_original' : null,
				})
			}
			const insertResponse = await supabaseService
				.from('media_vector')
				.insert(vectors)
				.select()

			/** Error response */
			const { data, error } = insertResponse
			if (data && data.length > 0) data.forEach((vector) => vectorsId.push(vector.id))
			if (error) {
				logger.error(ErrorCodes.db_insert_failed, insertResponse.error.message)
				return { isUnique, vectorsId }
			}
			logger.debug(`${data.length} vectors inserted in database.`)
		}
	} catch (error) {
		logger.error(ErrorCodes.internal_server_error, `Error inserting vector in database: ${error}`)
		/** Clean the already push if there is an error */
		if (vectorsId.length > 0) {
			const deleteResponse = await supabaseService.from('media_vector').delete().in('id', vectorsId).select()

			if (deleteResponse.error) logger.fatalError(ErrorCodes.db_delete_failed, deleteResponse.error.message)
			logger.debug(`Vectors deleted from database with ids ${vectorsId}`)
			logger.debug(deleteResponse)
		}
		return { isUnique, vectorsId }
	}

	/** Post vectors response */
	if (post && post.id && vectorsId.length === DIHEDRAL_AMOUNT) {
		const postDuplicateCount = await supabaseService.rpc('get_post_duplicate_count', {
			p_post_id: post.id,
			p_threshold: DISTANCE_THRESHOLD,
		})
		logger.info(`Media of post ${post.id} have ${postDuplicateCount.data} duplicate vectors.`)
		return { isUnique: postDuplicateCount.data === 0, vectorsId }
	}

	/** User vectors response */
	else if (user && user.id && vectorsId.length === DIHEDRAL_AMOUNT) {
		const userDuplicateCount = await supabaseService.rpc('get_user_duplicate_count', {
			p_user_id: user.id,
			p_threshold: DISTANCE_THRESHOLD,
		})
		logger.info(`Media of user ${user.id} have ${userDuplicateCount.data} duplicate vectors.`)
		return { isUnique: userDuplicateCount.data === 0, vectorsId }
	}

	/** Default vectors response */
	return { isUnique, vectorsId }
}
