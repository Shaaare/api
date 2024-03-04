import Stripe  from 'npm:stripe@14.19.0'

const makeStripeClientProvider = (): Stripe => {
	const apiKey = Deno.env.get('STRIPE_API_KEY') || ''
	const stripe = new Stripe(apiKey, {
		// apiVersion: LatestApiVersion,
		typescript: true,
	})
	return stripe
}
export const createStripeSession = async (userId: number, walletAddress: string): Promise<Stripe.Identity.VerificationSession> => {
	const stripe = await makeStripeClientProvider()
	const createdVerificationSession = await stripe.identity.verificationSessions.create({
		type: 'document',
		metadata: {
			userId,
			walletAddress,
		},
	})
	return createdVerificationSession
}
