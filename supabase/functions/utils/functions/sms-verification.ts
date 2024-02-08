import twilio from 'npm:twilio@4.21.0'

const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID') || ''
const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN') || ''
const TWILIO_VERIFICATION_SERVICE_SID = Deno.env.get('TWILIO_VERIFICATION_SERVICE_SID') || ''

export const sendVerificationCode = async (phoneNumber: string) => {
	if (!phoneNumber) throw new Error('No phone number provided.')
	try {
		const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
		const verification = await client
			.verify
			.v2
			.services(TWILIO_VERIFICATION_SERVICE_SID)
			.verifications
			.create({
				to: phoneNumber,
				channel:'sms',
			})
    
		/** TODO: Save in database */
		// !!! verification.sid !!!
		// verification: {
		//   "sid": "VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
		//   "account_sid": "ACXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
		//   "friendly_name": "My First Verify Service",
		//   "code_length": 4,
		//   "lookup_enabled": false,
		//   "psd2_enabled": false,
		//   "skip_sms_to_landlines": false,
		//   "dtmf_input_required": false,
		//   "tts_name": "name",
		//   "do_not_share_warning_enabled": false,
		//   "custom_code_enabled": true,
		//   "push": {
		//     "include_date": false,
		//     "apn_credential_sid": "CRXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
		//     "fcm_credential_sid": null
		//   },
		//   "totp": {
		//     "issuer": "test-issuer",
		//     "time_step": 30,
		//     "code_length": 3,
		//     "skew": 2
		//   },
		//   "default_template_sid": "HJXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
		//   "verify_event_subscription_enabled": false,
		//   "date_created": "2015-07-30T20:00:00Z",
		//   "date_updated": "2015-07-30T20:00:00Z",
		//   "url": "https://verify.twilio.com/v2/Services/VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
		//   "links": {
		//     "verification_checks": "https://verify.twilio.com/v2/Services/VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/VerificationCheck",
		//     "verifications": "https://verify.twilio.com/v2/Services/VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/Verifications",
		//     "rate_limits": "https://verify.twilio.com/v2/Services/VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/RateLimits",
		//     "messaging_configurations": "https://verify.twilio.com/v2/Services/VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/MessagingConfigurations",
		//     "entities": "https://verify.twilio.com/v2/Services/VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/Entities",
		//     "webhooks": "https://verify.twilio.com/v2/Services/VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/Webhooks",
		//     "access_tokens": "https://verify.twilio.com/v2/Services/VAXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX/AccessTokens"
		//   }
		// }
      
	} catch (e) {
		console.error(e)
		throw new Error(`Twilio as failed to send verification code to ${phoneNumber}.`)
	}
}

export const verificationChecks = (phoneNumber: string, code: string) => {
	if (!phoneNumber) throw new Error('No phone number provided.')
	if (!code) throw new Error('No code provided.')
	try {
		const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
		const verificationCheck  = client
			.verify
			.v2
			.services(TWILIO_VERIFICATION_SERVICE_SID)
			.verificationChecks
			.create({
				to: phoneNumber,
				code: code,
			})
		
		// TODO: verification.status === 'approved' -> save in database
		// TODO: verification.status === 'pending' si incorecte -> ???

	} catch (e) {
		console.error(e)
		throw new Error(`Twilio as failed to verify code ${code} for ${phoneNumber}.`)
	}
}