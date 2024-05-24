import { OpenAIDetail, processOpenAINotation } from './process-openai-notation.ts'
import { getAnalysisPostPrompt, getAnalysisUserPrompt } from '../../notation/prompts/index.ts'
import { supabaseService } from '../../utils/database/supabase-client.ts'
import { Logger } from '../../utils/error/logger.ts'
import { ImageOptimizer } from '../../utils/functions/image-optimizer.ts'
import { retrieveMediaPath } from '../../utils/functions/retrieve-media-path.ts'
import { IAnalysisRequest } from '../interfaces/openai-request.interface.ts'

const IMAGE_OPTIMIZATION = (Deno.env.get('IMAGE_OPTIMIZATION') || 'false').toLowerCase() === 'true'
const OPENAI_INPUT_IMAGE_DETAIL = (Deno.env.get('OPENAI_INPUT_IMAGE_DETAIL') || 'low') as OpenAIDetail

export const openaiAnalysis = async ({ media_url, table, user_id, logger }: IAnalysisRequest & { logger: Logger }) => {
	/** Prompt */
	let prompt: string | undefined
	if (table === 'post') prompt = getAnalysisPostPrompt()
	else if (table === 'user') prompt = getAnalysisUserPrompt()
	if (!prompt) throw new Error('Prompt not found.')

	/** Media base64 */
	let mediaBase64: string | null
	if (IMAGE_OPTIMIZATION) {
		mediaBase64 = await ImageOptimizer.fetchBase64FromTxt(media_url)
	} else {
		const path = retrieveMediaPath(media_url, table)
		const imageOptimizer = new ImageOptimizer({ path, supabase: supabaseService, logger })
		mediaBase64 = await imageOptimizer.fetchBase64()
	}
	if (!mediaBase64) throw new Error(`Media ${media_url} from user ${user_id} not found.`)

	/** Sent request */
	logger.debug({ detail: OPENAI_INPUT_IMAGE_DETAIL })
	return await processOpenAINotation({
		mediaBase64,
		prompt,
		detail: OPENAI_INPUT_IMAGE_DETAIL,
		logger,
	})
}