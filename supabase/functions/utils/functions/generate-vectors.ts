import { supabaseService } from '../database/supabase-client.ts'
import { ErrorCodes } from '../error/codes.error.ts'

export const generateVectors = async ({ url, table }:{ url: string, table: string }) => {
	/** Generate file vectors */
	let newVectors: number[][] = []

	/** Generate vectors with original file */
	const { data, error } = await supabaseService.functions.invoke('create-vectors-from-url', {
		body: { url, table },
	})
	if (data && (!error && !data.error)) {
		newVectors = data as number[][]
	}	else if (error || data?.error) {
		const e =  error || data?.error
		console.warn(ErrorCodes.media_vector_update_failed, e as Error)
		/** Generate vectors with resized file */
		const { data: dataVectors, error: errorVectors } = await supabaseService.functions.invoke('create-vectors-from-signed-url', {
			body: { url, table },
		})
		if (dataVectors && (!errorVectors && !dataVectors.error)) {
			newVectors = dataVectors as number[][]
		}
		else if (errorVectors || dataVectors?.error) {
			const e =  errorVectors || dataVectors?.error
			console.error(e)
			throw new Error(`Generate vectors for ${table} has failed with url: ${url}`)
		}
	}
	return newVectors
}
