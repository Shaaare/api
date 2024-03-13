import { HttpsProxyAgent } from 'https-proxy-agent'
import Stripe from 'stripe'

const STRIPE_RESTRICTED_API_KEY = process.env.STRIPE_RESTRICTED_API_KEY || ''
const FIXIE_URL = process.env.FIXIE_URL || ''
const apiVersion = '2023-10-16'

export const handler = async (event) => {
	const sessionId = event.sessionId
	const httpAgentInstance = new HttpsProxyAgent(FIXIE_URL)
	const stripe = new Stripe(STRIPE_RESTRICTED_API_KEY, {
		apiVersion,
		typescript: false,
		maxNetworkRetries: 1,
		httpAgent: httpAgentInstance,
		timeout: 1000,
		telemetry: true,
	})

	const { verified_outputs } = await stripe.identity.verificationSessions.retrieve(sessionId, {
		expand: ['verified_outputs.dob'],
	})

	if (verified_outputs === null || verified_outputs.dob === null)
		throw new Error('Verified outputs not found')

	return {
		statusCode: 200,
		body: JSON.stringify(verified_outputs.dob),
	}
}
