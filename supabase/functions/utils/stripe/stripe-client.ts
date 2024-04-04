import Stripe from 'npm:stripe@14.19.0'

const STRIPE_API_KEY = Deno.env.get('STRIPE_API_KEY') || ''
export const STRIPE_API_VERSION = '2023-10-16'

export const stripeClient = new Stripe(STRIPE_API_KEY, {
	apiVersion: STRIPE_API_VERSION,
	typescript: true,
})