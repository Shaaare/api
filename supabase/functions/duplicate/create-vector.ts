import { Buffer } from 'https://deno.land/std@0.166.0/node/internal/buffer.mjs'
import { Logger } from '../utils/error/logger.ts'

import { InvokeCommand, LambdaClient } from 'https://esm.sh/@aws-sdk/client-lambda'
import { imageStorageToBase64String } from '../utils/functions/image-storage-to-base-64-string.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'


const AWS_REGION = Deno.env.get('AWS_REGION') || ''
const AWS_ACCESS_KEY_ID = Deno.env.get('AWS_ACCESS_KEY_ID') || ''
const AWS_SECRET_ACCESS_KEY = Deno.env.get('AWS_SECRET_ACCESS_KEY') || ''
const AWS_LAMBDA_FUNCTION_NAME = Deno.env.get('AWS_LAMBDA_FUNCTION_NAME') || ''

interface LambdaResponse {
	statusCode: number
	headers: {
		[header: string]: string
	}
	body: string
}

export const createVectors = async (path: string, logger: Logger): Promise<number[][]> => {
	try {
		const base64 = await imageStorageToBase64String(path, logger)
		logger.debug({ base64 })

		if (!base64) throw new Error(`No base64 found from ${path}`)
		const payload = {
			body: base64,
		}

		const lambdaClient = new LambdaClient({
			region: AWS_REGION,
			credentials: {
				accessKeyId: AWS_ACCESS_KEY_ID,
				secretAccessKey: AWS_SECRET_ACCESS_KEY,
			},
		})

		const invokeCommand = new InvokeCommand({
			FunctionName: AWS_LAMBDA_FUNCTION_NAME,
			Payload: JSON.stringify(payload),
		})

		const lambdaResponseClient = await lambdaClient.send(invokeCommand)

		if (lambdaResponseClient.Payload != undefined) {
			const lambdaReadableResponse = Buffer.from(lambdaResponseClient.Payload).toString()

			const lambdaResponse: LambdaResponse = JSON.parse(lambdaReadableResponse)

			return JSON.parse(lambdaResponse.body) as number[][]
		} else {
			throw new Error('Payload from lambda response is undefined')
		}

	} catch (error) {
		logger.error(ErrorCodes.internal_server_error, error)
		throw new Error(error)
	}
}
