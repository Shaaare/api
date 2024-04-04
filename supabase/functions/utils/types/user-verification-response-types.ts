type SendCodeAttempt = {
  attempt_sid: string,
  channel: string,
  time: string
}

export type TwilioVerificationResponse = {
  account_sid: string
  amount: string
  channel: string
  date_created: string
  date_updated: string
  lookup: object
  payee: string
  send_code_attempts: SendCodeAttempt[]
  service_sid: string
  sna: object
  sid: string
  status: string
  to: string
  url: string
  valid: boolean
}

export type TwilioVerificationCheckResponse = {
  sid: string
  service_sid: string
  account_sid: string
  to: string
  channel: string
  status: string
  valid: boolean
  amount: string
  payee: string
  sna_attempts_error_codes: object[]
  date_created: string
  date_updated: string
}