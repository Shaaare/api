import OpenAI from 'npm:openai@^4.28.4'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { INotationResponse } from './interfaces/notation-response.interface.ts'
import { notationPrompt } from './prompts/notation.ts'
import { Logger } from '../utils/error/logger.ts'

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY') || ''

export type OpenAIDetail = 'low' | 'high' | 'auto'

interface IOpenAINotationRequest {
	media_url: string
	profile_pic?: string | null
	detail: OpenAIDetail
}

const prepareRequest = ({ media_url, profile_pic, detail }: IOpenAINotationRequest): OpenAI.Chat.Completions.ChatCompletionMessageParam => {
	/** Prepare request */
	const request: OpenAI.Chat.Completions.ChatCompletionMessageParam = {
		role: 'user',
		content: [
			{
				type: 'text',
				text: notationPrompt,
			},
		],
	}
	
	/** Prepare content from request */
	const content = request.content as OpenAI.Chat.Completions.ChatCompletionContentPart[]
	// Add profile_pic content if exist
	if (profile_pic) {
		content.push({
			type: 'image_url',
			image_url: {
				url: profile_pic,
				detail,
			},
		})	
	}
	// Add media_url content
	content.push({
		type: 'image_url',
		image_url: {
			url: media_url,
			detail,
		},
	})

	return request
}

const formatResponse = (
	gptResponse: OpenAI.Chat.Completions.ChatCompletion,
	media_url: string,
	logger: Logger
): INotationResponse => {
	let dataString = ''
	if (gptResponse) {
		if (gptResponse.choices && gptResponse.choices.length > 0) {			
			logger.debug(`There are ${gptResponse.choices.length} choices for ${media_url}.`)
			const choice = gptResponse.choices[0]
			if (choice) dataString = choice.message?.content || ''
		}
	}

	logger.debug(`Choice selected for ${media_url}: ${dataString}`)

	let output: INotationResponse
	try {
		const outputString = dataString.replace(/```json|```|\n|\t/g, '')
		output = JSON.parse(outputString)
	} catch (e) {
		logger.error(ErrorCodes.internal_server_error, e)
		throw new Error('OpenAI response parsing as failed.')
	}
	return output
}

export const processOpenAINotation = async ({ media_url, profile_pic, detail }: IOpenAINotationRequest, logger: Logger): Promise<INotationResponse> => {
	let gptResponse: OpenAI.Chat.Completions.ChatCompletion

	try {
		const request = prepareRequest({ media_url, profile_pic, detail })

		/** Send request */
		const openai = new OpenAI({ apiKey: OPENAI_API_KEY })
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
				max_tokens: 2000,
			})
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
	return formatResponse(gptResponse, media_url, logger)
}