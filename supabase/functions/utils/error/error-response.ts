export const ErrorResponse = (code: string, message: string, status?: number): Response => {
	console.error(`${code}: ${message}`)
	return new Response(
		JSON.stringify({
			error: {
				code,
				message,
				status,
			},
		}),
		{ headers: { 'Content-Type': 'application/json' }, status },
	)
}