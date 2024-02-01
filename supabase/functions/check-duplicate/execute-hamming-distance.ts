import { supabaseService } from '../utils/database/supabase-client.ts'
import Jimp from 'npm:jimp@0.22.10'

type ExecuteHammingDistanceRequest = {
	path: string
	table: 'post' | 'user'
}
type ExecuteHammingDistanceResult = {
	mediaHash: string
	records: Record<string, unknown> | null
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
		const { data } = await supabaseService.rpc('exec_hamming_distance', { new_hash: mediaHash })
		console.info('exec_hamming_distance result:\n', JSON.stringify(data, null, 2))
		records = data
	}
	// Todo User database function

	return { mediaHash, records }
}
