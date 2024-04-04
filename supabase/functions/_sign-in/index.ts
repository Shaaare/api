import { supabaseAnon } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'

export interface ISignUpRequest {
  email: string;
  password: string;
}

/** @dev !!! Don't deploy !!! Use for local dev only */
Deno.serve(async (req) => {
	console.log('Start `_sign-in` EF')
	const { email, password } = await req.json() as ISignUpRequest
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
