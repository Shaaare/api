import OpenAI from 'npm:openai@^4.28.4'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { INotationResponse } from './interfaces/notation-response.interface.ts'
import { notationPrompt } from './prompts/notation.ts'
import { Logger } from '../utils/error/logger.ts'
import { imageUrlToBase64 } from '../utils/functions/url-to-base64.ts'

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY') || ''

export type OpenAIDetail = 'low' | 'high' | 'auto'

interface IOpenAINotationRequest {
	media_url: string
	profile_pic?: string | null
	detail: OpenAIDetail
}

const prepareRequest = ({
	media_base64,
	profile_pic_base64,
	detail,
}: { media_base64: string; profile_pic_base64?: string | null | undefined; detail: OpenAIDetail }): OpenAI.Chat.Completions.ChatCompletionMessageParam => {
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
	if (profile_pic_base64) {
		content.push({
			type: 'image_url',
			image_url: {
				url: profile_pic_base64,
				detail,
			},
		})	
	}
	// Add media_url content
	content.push({
		type: 'image_url',
		image_url: {
			url: media_base64,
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

	if (!media_url) throw new Error('Missing media_url.')
	try {
		const media_base64 = 'data:image/jpeg;base64,' + await imageUrlToBase64(media_url)
		let profile_pic_base64: string | undefined
		if (profile_pic) profile_pic_base64 = 'data:image/jpeg;base64,' + await imageUrlToBase64(profile_pic)

		const request = prepareRequest({ media_base64, profile_pic_base64, detail })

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