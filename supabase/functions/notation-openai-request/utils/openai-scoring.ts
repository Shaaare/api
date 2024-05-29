import { OpenAIDetail, processOpenAINotation } from './process-openai-notation.ts'
import { getScoringPostPrompt, getScoringUserPrompt } from '../../notation/prompts/index.ts'
import { Logger } from '../../utils/error/logger.ts'
import { IScoringRequest } from '../interfaces/openai-request.interface.ts'

const OPENAI_INPUT_IMAGE_DETAIL = (Deno.env.get('OPENAI_INPUT_IMAGE_DETAIL') || 'low') as OpenAIDetail

export const openaiScoring = ({ analysisResponse, table, logger }: IScoringRequest & { logger: Logger }) => {
	let prompt: string | undefined

	if (table === 'post') prompt = getScoringPostPrompt(analysisResponse)
	else if (table === 'user') prompt = getScoringUserPrompt(analysisResponse)
	else throw new Error('Prompt not found.')

	logger.debug({ detail: OPENAI_INPUT_IMAGE_DETAIL })
	return processOpenAINotation({
		prompt,
		detail: OPENAI_INPUT_IMAGE_DETAIL,
		logger,
	})
}