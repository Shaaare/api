export const ErrorResponse = (code: string, message: string): Response => {
	console.error(`${code}: ${message}`)
	return new Response(
		JSON.stringify({
			error: {
				code,
				message,
			},
		}),
		{ headers: { 'Content-Type': 'application/json' } },
	)
}