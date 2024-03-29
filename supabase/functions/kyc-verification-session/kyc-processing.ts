import Stripe from 'npm:stripe@14.19.0'
import { KycRecord, KycStatus } from '../utils/types/common-types.ts'

const KYC_RETRIES_LIMIT = parseInt(Deno.env.get('KYC_RETRIES_LIMIT') || '3')

type KycEventProcessingRequest = {
  event: Stripe.Event
  kyc: KycRecord
}

type KycEventData = {
	status: KycStatus
	retries: number
	session_id: string
	last_error?: string | null
}

export const kycEventProcessing = ({ event, kyc }: KycEventProcessingRequest): KycEventData => {
	const { session_id } = kyc
	const retries = kyc.retries || 0
	const newLastError = (event?.data?.object as Stripe.Identity.VerificationSession)?.last_error || null
	const last_error = (newLastError && newLastError.code) ? newLastError.code : kyc.last_error || null

	switch (event.type) {
		case 'identity.verification_session.requires_input':
			if (retries < KYC_RETRIES_LIMIT)
				return {
					status: 'requires_input',
					retries: retries + 1,
					session_id,
					last_error,
				}
			return { status: 'redacted', retries, session_id: session_id }

		case 'identity.verification_session.processing':
			return { status: 'processing', retries, session_id: session_id, last_error }

		case 'identity.verification_session.verified':
			return { status: 'verified', retries, session_id: session_id, last_error }
		default:
			throw new Error('Unknow event')
	}
}