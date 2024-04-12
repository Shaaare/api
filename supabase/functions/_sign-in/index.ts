import { supabaseAnon } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'

export interface ISignUpRequest {
  email: string;
  password: string;
}

/** @dev !!! Don't deploy !!! Use for local dev only */
Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `_sign-in` EF')

	const { email, password } = await req.json() as ISignUpRequest
	if (!email) return logger.fatalError(ErrorCodes.parameter_invalid, 'Missing email.')
	if (!password) return logger.fatalError(ErrorCodes.parameter_invalid, 'Missing password.')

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
