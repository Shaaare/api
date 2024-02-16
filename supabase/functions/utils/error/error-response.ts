import { HttpErrorCodes } from './codes.error.ts'
import { ErrorCodes } from './codes.error.ts'

export const ErrorResponse = (code: ErrorCodes, message?: string): Response => {
	const status = HttpErrorCodes[code]
	return new Response(
		JSON.stringify({
			error: {
				code,
				message,
			},
		}),
		{ headers: { 'Content-Type': 'application/json' }, status },
	)
}