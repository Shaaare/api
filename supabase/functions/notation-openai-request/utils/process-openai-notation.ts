import OpenAI from 'npm:openai@4.42.0'
import { ErrorCodes } from '../../utils/error/codes.error.ts'
import { Logger } from '../../utils/error/logger.ts'
import { Json } from '../../utils/database/types/database.types.ts'
import { jsonSafeParse } from '../../utils/functions/json-safe-parse.ts'

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY') || ''
const OPENAI_API_MAX_TOKENS_RESPONSE = Deno.env.get('OPENAI_API_MAX_TOKENS_RESPONSE')
const MAX_TOKENS_RESPONSE = OPENAI_API_MAX_TOKENS_RESPONSE && OPENAI_API_MAX_TOKENS_RESPONSE !== '' ? parseInt(OPENAI_API_MAX_TOKENS_RESPONSE) : undefined

export type OpenAIDetail = 'low' | 'high' | 'auto'

interface IOpenAINotationRequest {
	mediaBase64?: string
	profilePicBase64?: string | null
	prompt: string
	detail: OpenAIDetail
}

const prepareRequest = ({
	mediaBase64,
	profilePicBase64,
	prompt,
	detail,
}: IOpenAINotationRequest): OpenAI.Chat.Completions.ChatCompletionMessageParam => {
	/** Prepare request */
	const request: OpenAI.Chat.Completions.ChatCompletionMessageParam = {
		role: 'user',
		content: [
			{
				type: 'text',
				text: prompt,
			},
		],
	}

	/** Prepare content from request */
	const content = request.content as OpenAI.Chat.Completions.ChatCompletionContentPart[]

	/** Add profile_pic content if exist */
	if (profilePicBase64) {
		content.push({
			type: 'image_url',
			image_url: {
				url: profilePicBase64,
				detail,
			},
		})
	}

	/** Add media_url content */
	if (mediaBase64) {
		content.push({
			type: 'image_url',
			image_url: {
				url: mediaBase64,
				detail,
			},
		})
	}

	return request
}

const formatResponse = (
	gptResponse: OpenAI.Chat.Completions.ChatCompletion,
	logger: Logger,
): Json => {
	let dataString = ''
	if (gptResponse) {
		if (gptResponse.choices && gptResponse.choices.length > 0) {
			logger.debug(`There are ${gptResponse.choices.length} choices in GPT response.`)
			const choice = gptResponse.choices[0]
			if (choice) dataString = choice.message?.content || ''
		}
	}

	logger.debug(`Choice selected: ${dataString}`)

	let output: Json
	try {
		const outputString = dataString
			.replace(/```json|```|\n|\t/g, '')
			.replace(/": undefined/g, '": null')
		output = jsonSafeParse(outputString)
	} catch (e) {
		logger.warn(ErrorCodes.openai_bad_json_format, dataString)
		logger.error(ErrorCodes.openai_bad_json_format, e)
		throw new Error('OpenAI response parsing as failed.')
	}
	return output
}

export const processOpenAINotation = async ({ mediaBase64, profilePicBase64, prompt, detail, logger }: IOpenAINotationRequest & { logger: Logger }): Promise<Json> => {
	logger.debug({ MAX_TOKENS_RESPONSE })
	let gptResponse: OpenAI.Chat.Completions.ChatCompletion
	// if (!mediaBase64) throw new Error('Missing media base64.')
	try {
		/** Media base64 */
		const media_base64 = mediaBase64 ? 'data:image/jpeg;base64,' + mediaBase64 : undefined

		/** Profile Pic base64 */
		let profile_pic_base64: string | null = null
		if (profilePicBase64) {
			profile_pic_base64 = 'data:image/jpeg;base64,' + profilePicBase64
		}

		const request = prepareRequest({
			mediaBase64: media_base64,
			profilePicBase64: profile_pic_base64,
			prompt,
			detail,
		})
		logger.debug({ openaiRequest: request })

		/** Send request */
		const openai = new OpenAI({ apiKey: OPENAI_API_KEY })
		logger.debug('OpenAI client initialized.')
		try {
			gptResponse = await openai.chat.completions.create({
				model: 'gpt-4-vision-preview',
				messages: [
					{
						role: 'system',
						content:
						'You are an ai with gpt-4-vision-preview model. Always returns a Json response that can be interpreted by an api.',
					},
					request,
				],
				max_tokens: MAX_TOKENS_RESPONSE,
			})
			logger.debug({ gptResponse })
		}	catch (e) {
			const { type, message, status, error, headers } = e
			if (type) {
				const openAiError = new OpenAI.APIError(status, error, message, headers)
				logger.error(ErrorCodes.openai_api_error, openAiError)
			}
			else logger.error(ErrorCodes.openai_failed, e)
			throw new Error('OpenAI processing as failed.')
		}

	} catch (e) {
		logger.error(ErrorCodes.internal_server_error, e)
		throw new Error('OpenAI processing as failed.')
	}

	/** Response */
	const response = formatResponse(gptResponse, logger)
	logger.debug({ gptResponseFormated: response })
	return response
}