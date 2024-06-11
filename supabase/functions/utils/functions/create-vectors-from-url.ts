import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../database/types/database.types.ts'
import { Logger } from '../error/logger.ts'
import { retrieveMediaPath } from './retrieve-media-path.ts'
import { ImageOptimizer } from './image-optimizer.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { createVectors } from '../../duplicate/create-vector.ts'

type RegenVectorsParams = { url: string, table: string, supabase: SupabaseClient<Database>, logger: Logger }

export const createVectorsFromUrl = async ({ url, table, supabase, logger }: RegenVectorsParams): Promise<number[][]> => {
	const path = retrieveMediaPath(url, table)
	logger.debug({ path })

	const imageOptimizer = new ImageOptimizer({ path, supabase, logger })
	const base64String = await imageOptimizer.startOptimization()
	if (!base64String) {
		logger.error(ErrorCodes.file_load_failed, 'Base64 generation has failed.')
		return []
	}
	logger.debug(`Base64 height: ${base64String.length}.`)

	return createVectors(base64String, logger)
}