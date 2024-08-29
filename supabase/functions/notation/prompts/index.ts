import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database, Json } from '../../utils/database/types/database.types.ts'
import { _analysisPostPrompt } from './_dev/analysis-post.ts'
import { _analysisUserPrompt } from './_dev/analysis-user.ts'
import { _scoringPostPrompt } from './_dev/scoring-post.ts'
import { _scoringUserPrompt } from './_dev/scoring-user.ts'
import { analysisPostPrompt } from './prod/analysis-post.ts'
import { analysisUserPrompt } from './prod/analysis-user.ts'
import { scoringPostPrompt } from './prod/scoring-post.ts'
import { scoringUserPrompt } from './prod/scoring-user.ts'

const DOPPLER_ENVIRONMENT = Deno.env.get('DOPPLER_ENVIRONMENT') || 'dev'

/** Post analysis */
export const getAnalysisPostPrompt = () => {
	if (DOPPLER_ENVIRONMENT.toLowerCase() === 'dev') return _analysisPostPrompt
	return analysisPostPrompt
}

/** Post scoring */
export const getScoringPostPrompt = (analysisResponse: Json) => {

	if (DOPPLER_ENVIRONMENT.toLowerCase() === 'dev') return _scoringPostPrompt.replace('$$analysisResponse$$', JSON.stringify(analysisResponse))
	return scoringPostPrompt.replace('$$analysisResponse$$', JSON.stringify(analysisResponse))
}

/** Post scoring dynamic prompt */
export const getScoringPostDynamicPrompt = async ({ prompt_id, supabase }: { prompt_id: number, supabase: SupabaseClient<Database> }) => {
	if (!prompt_id) throw new Error('prompt_id is required.')
	const { data, error } = await supabase
		.from('prompt')
		.select('*')
		.eq('id', prompt_id)
		.single()

	if (error) throw new Error(error.message)
	if (!data) throw new Error('Prompt not found.')
	return data.prompt
}

/** User analysis */
export const getAnalysisUserPrompt = () => {
	if (DOPPLER_ENVIRONMENT.toLowerCase() === 'dev') return _analysisUserPrompt
	return analysisUserPrompt
}

/** User scoring */
export const getScoringUserPrompt = (analysisResponse: Json) => {
	if (DOPPLER_ENVIRONMENT.toLowerCase() === 'dev') return _scoringUserPrompt.replace('$$analysisResponse$$', JSON.stringify(analysisResponse))
	return scoringUserPrompt.replace('$$analysisResponse$$', JSON.stringify(analysisResponse))
}