import Stripe from 'npm:stripe@15.5.0'
import { InvokeCommand, LambdaClient, InvokeCommandOutput } from 'npm:@aws-sdk/client-lambda@3.750.0'
import { Logger } from '../error/logger.ts'
import { ErrorCodes } from '../error/codes.error.ts'

const AWS_REGION = Deno.env.get('AWS_REGION') || ''
const AWS_ACCESS_KEY_ID = Deno.env.get('AWS_ACCESS_KEY_ID') || ''
const AWS_SECRET_ACCESS_KEY = Deno.env.get('AWS_SECRET_ACCESS_KEY') || ''
const AWS_LAMBDA_FUNCTION_NAME = Deno.env.get('STRIPE_RESTRICTED_AWS_LAMBDA') || ''

interface LambdaResponse {
	statusCode: number
	headers: {
		[header: string]: string
	}
	body: string
}

export const retrieveDob = async (sessionId: string, logger: Logger): Promise<Stripe.Identity.VerificationSession.VerifiedOutputs.Dob> => {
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
		Payload: JSON.stringify({ sessionId }),
	})

	let lambdaResponseClient: InvokeCommandOutput | null = null
	try {
		lambdaResponseClient = await lambdaClient.send(invokeCommand)
	} catch (e) {
		logger.error(ErrorCodes.aws_lambda_error, e as Error)
		throw new Error('LambdaClient instanciation has failed.')
	}
	if (!lambdaResponseClient) throw new Error('AWS Lambda response is null.')

	if (lambdaResponseClient.Payload != undefined) {
		/** Parse lambda response */
		const lambdaReadableResponse = lambdaResponseClient.Payload.transformToString()
		let lambdaResponse: LambdaResponse
		try {
			lambdaResponse = JSON.parse(lambdaReadableResponse)
		} catch (e) {
			logger.error(ErrorCodes.internal_server_error, e)
			throw new Error('Fail to parse lambda response.')
		}
		if (!lambdaResponse.body) throw new Error('Lambda response body is undefined.')

		/** DOB Response */
		let dob: Stripe.Identity.VerificationSession.VerifiedOutputs.Dob
		try {
			dob = JSON.parse(lambdaResponse.body)
		} catch (e) {
			logger.error(ErrorCodes.internal_server_error, e)
			throw new Error('Fail to parse DOB from body response.')
		}
		return dob
	} else {
		throw new Error('Payload from lambda response is undefined')
	}
}