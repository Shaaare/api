const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')

type SendMailParams = {
  from: string
  to: string
  subject: string
  html: string
}

export const sendMail = async ({ from, to, subject, html }: SendMailParams) => {
	if (!RESEND_API_KEY) throw new Error('Missing env value: RESEND_API_KEY')
	return fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${RESEND_API_KEY}`,
		},
		body: JSON.stringify({
			from,
			to,
			subject,
			html,
		}),
	})
}