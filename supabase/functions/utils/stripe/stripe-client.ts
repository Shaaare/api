import Stripe from 'npm:stripe@15.3.0'

const STRIPE_API_KEY = Deno.env.get('STRIPE_API_KEY') || ''
export const STRIPE_API_VERSION = '2024-04-10'

export const stripeClient = new Stripe(STRIPE_API_KEY, {
	apiVersion: STRIPE_API_VERSION,
	typescript: true,
})