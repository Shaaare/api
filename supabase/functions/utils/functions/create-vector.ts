import { ErrorCodes } from '../error/codes.error.ts'
import { Logger } from '../error/logger.ts'
import { InvokeCommand, LambdaClient, InvokeCommandOutput } from 'npm:@aws-sdk/client-lambda@3.750.0'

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

	logger.debug({ payload })

	let lambdaClient: LambdaClient | null = null

	try {
		lambdaClient = new LambdaClient({
			region: AWS_REGION,
			credentials: {
				accessKeyId: AWS_ACCESS_KEY_ID,
				secretAccessKey: AWS_SECRET_ACCESS_KEY,
			},
		})
	} catch (e) {
		logger.error(ErrorCodes.aws_lambda_error, e as Error)
		throw new Error('LambdaClient instanciation has failed.')
	}

	if (!lambdaClient) throw new Error('LambdaClient not instenciate.')

	const invokeCommand = new InvokeCommand({
		FunctionName: AWS_LAMBDA_FUNCTION_NAME,
		Payload: JSON.stringify(payload),
	})

	let lambdaResponseClient: InvokeCommandOutput | null = null
	try {
		lambdaResponseClient = await lambdaClient.send(invokeCommand)
	} catch (e) {
		logger.error(ErrorCodes.aws_lambda_error, e as Error)
		throw new Error('Lambda invokation has failed.')
	}
	if (!lambdaResponseClient) throw new Error('AWS Lambda response is null.')

	if (lambdaResponseClient.Payload != undefined) {
		const lambdaReadableResponse = lambdaResponseClient.Payload.transformToString()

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
