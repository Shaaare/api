import { supabaseAnon } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { parseRequest } from '../utils/functions/parse-request.ts'

export interface ISignUpRequest {
  email: string;
  password: string;
}

/** @deb !!! Don't deploy !!! Use for local dev only */
Deno.serve(async (req) => {
	const { email, password } = await parseRequest<ISignUpRequest>(req)
	if (!email) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing email.')
	if (!password) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing password.')

	const { data, error } = await supabaseAnon.auth.signInWithPassword({
		email,
		password,
	})

	return new Response(
		JSON.stringify({
			data,
			error,
		}),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
