import { Buffer } from 'https://deno.land/std@0.166.0/node/internal/buffer.mjs'
import { Logger } from '../utils/error/logger.ts'
import { InvokeCommand, LambdaClient } from 'https://esm.sh/@aws-sdk/client-lambda@3.556.0'

const AWS_REGION = Deno.env.get('AWS_REGION') || ''
const AWS_ACCESS_KEY_ID = Deno.env.get('AWS_ACCESS_KEY_ID') || ''
const AWS_SECRET_ACCESS_KEY = Deno.env.get('AWS_SECRET_ACCESS_KEY') || ''
const AWS_LAMBDA_FUNCTION_NAME = Deno.env.get('PDQHASH_AWS_LAMBDA') || ''

interface LambdaResponse {
	errorMessage?: string
	errorType?: string
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	stackTrace?: any[]
	statusCode: number
	headers: {
		[header: string]: string
	}
	body: string
}

export const createVectors = async (base64: string, logger: Logger): Promise<number[][]> => {
	if (!base64) throw new Error('base64 is empty.')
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
		logger.debug({ lambdaResponse })
		if (lambdaResponse && lambdaResponse.errorMessage) {
			throw new Error(lambdaResponse.errorMessage)
		}

		return JSON.parse(lambdaResponse.body) as number[][]
	} else {
		throw new Error('Payload from lambda response is undefined')
	}
}
