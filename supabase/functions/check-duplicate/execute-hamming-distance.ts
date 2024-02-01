import { supabaseService } from '../utils/database/supabase-client.ts'
import Jimp from 'npm:jimp@0.22.10'
import { Tables } from '../utils/database/types/database.types.ts'

type ExecuteHammingDistanceRequest = {
	path: string
	table: 'post' | 'user'
}
type ExecuteHammingDistanceResult = {
	mediaHash: string
	records: Tables<'post'>[] | Tables<'user'>[] | null
}

export const executeHammingDistance = async ({
	path,
	table,
}: ExecuteHammingDistanceRequest): Promise<ExecuteHammingDistanceResult> => {
	let mediaHash = ''
	let records = null
	// Get the image signed URL
	const { data, error } = await supabaseService.storage.from('global').createSignedUrl(path, 60, {})
	if (error) throw error

	// Create image hash with JIMP
	mediaHash = await Jimp.read(data?.signedUrl)
		.then((jimpMedia) => {
			return jimpMedia.hash(2)
		})
		.catch((err) => {
			throw err
		})
	console.info({ mediaHash })

	// Look for the distance in the database
	if (table === 'post') {
		const { data } = await supabaseService.rpc('exec_hamming_distance_post', { new_hash: mediaHash })
		if (data && data?.length > 0) {
			console.info(
				`Execution of hamming distance for ${path} found these duplicates: \n`,
				data?.forEach((record: Tables<'post'>) => {
					console.info(`- Post ${record.id} \n`)
				}),
			)
		}
		records = data
	}
	// Todo User database function
	// if (table === 'user') {
	// 	const { data } = await supabaseService.rpc('exec_hamming_distance', { new_hash: mediaHash })
	// 	// console.info('exec_hamming_distance result:\n', JSON.stringify(data, null, 2))
	// 	if(data && data?.length > 0 ) {
	// 		console.info(`Execution of hamming distance for ${path} found these duplicates on: \n`)
	// 		data?.forEach((record: Tables<'user'>) => {
	// 			console.info(`- User ${record.id} with hash of ${record.media_hash}`)
	// 		})
	// 	}
	// 	records = data
	// }
	return { mediaHash, records }
}
