import { OpenAIDetail, processOpenAIRequest } from './process-openai-request.ts'
import { getScoringPostDynamicPrompt } from '../../notation/prompts/index.ts'
import { Logger } from '../../utils/error/logger.ts'
import { IScoringDynamicPromptRequest } from '../interfaces/openai-request.interface.ts'
import { supabaseService } from '../../utils/database/supabase-client.ts'
import { ImageOptimizer } from '../../utils/functions/image-optimizer.ts'
import { retrieveMediaPath } from '../../utils/functions/retrieve-media-path.ts'

const IMAGE_OPTIMIZATION = (Deno.env.get('IMAGE_OPTIMIZATION') || 'false').toLowerCase() === 'true'
const OPENAI_INPUT_IMAGE_DETAIL = (Deno.env.get('OPENAI_INPUT_IMAGE_DETAIL') || 'low') as OpenAIDetail

export const openaiScoringDynamicPrompt = async ({ media_url, table, post_id, prompt_id, logger }: IScoringDynamicPromptRequest & { logger: Logger }) => {
	let prompt: string | undefined

	if (table === 'post') prompt = await getScoringPostDynamicPrompt({ prompt_id, supabase: supabaseService })
	else throw new Error('Prompt not found.')

	/** Media base64 */
	let mediaBase64: string | null
	if (IMAGE_OPTIMIZATION) {
		mediaBase64 = await ImageOptimizer.fetchBase64FromTxt(media_url)
	} else {
		const path = retrieveMediaPath(media_url, table)
		const imageOptimizer = new ImageOptimizer({ path, supabase: supabaseService, logger })
		mediaBase64 = await imageOptimizer.fetchBase64()
	}
	if (!mediaBase64) throw new Error(`Media ${media_url} from post ${post_id} not found.`)

	logger.debug({ detail: OPENAI_INPUT_IMAGE_DETAIL })
	return processOpenAIRequest({
		mediaBase64,
		prompt,
		detail: OPENAI_INPUT_IMAGE_DETAIL,
		logger,
	})
}