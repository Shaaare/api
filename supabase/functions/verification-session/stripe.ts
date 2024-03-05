import Stripe from 'npm:stripe@14.19.0'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'

const apiVersion = '2023-10-16'

const makeStripeClientProvider = (): Stripe => {
	const apiKey = Deno.env.get('STRIPE_API_KEY') || ''
	const stripe = new Stripe(apiKey, {
		apiVersion,
		typescript: true,
	})
	return stripe
}
export const createStripeSession = async (
	userId: number,
	walletAddress: string,
	logger: Logger,
): Promise<Stripe.Identity.VerificationSession> => {
	try {
		const stripe = await makeStripeClientProvider()
		const createdVerificationSession = await stripe.identity.verificationSessions.create({
			type: 'document',
			metadata: {
				userId,
				walletAddress,
			},
		})
		return createdVerificationSession
	} catch (error) {
		logger.error(ErrorCodes.internal_server_error,`Fail to create verification session of user ${userId} with: ${JSON.stringify(error)}`)
		throw new Error('Fail to create session.')
	}
	
}

export const createEphemeralKey = async (sessionId: string, userId: number, logger: Logger): Promise<Stripe.EphemeralKey> => {
	try {
		const stripe = await makeStripeClientProvider()
		const ephemeralKey = await stripe.ephemeralKeys.create(
			{ verification_session: sessionId },
			{
				apiVersion,
			},
		)
		return ephemeralKey
	} catch (error) {
		logger.error(ErrorCodes.internal_server_error,`Fail to create ephemeral key of user ${userId} with: ${JSON.stringify(error)}`)
		throw new Error('Fail to create session.')
	}
}
