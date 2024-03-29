import { Buffer } from 'https://deno.land/std@0.166.0/node/internal/buffer.mjs'
import Stripe from 'npm:stripe@14.19.0'
import { InvokeCommand, LambdaClient } from 'https://esm.sh/@aws-sdk/client-lambda@3.540.0'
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
	const lambdaClient = new LambdaClient({
		region: AWS_REGION,
		credentials: {
			accessKeyId: AWS_ACCESS_KEY_ID,
			secretAccessKey: AWS_SECRET_ACCESS_KEY,
		},
	})

	const invokeCommand = new InvokeCommand({
		FunctionName: AWS_LAMBDA_FUNCTION_NAME,
		Payload: JSON.stringify({ sessionId }),
	})

	const lambdaResponseClient = await lambdaClient.send(invokeCommand)

	if (lambdaResponseClient.Payload != undefined) {
		/** Parse lambda response */
		const lambdaReadableResponse = Buffer.from(lambdaResponseClient.Payload).toString()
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