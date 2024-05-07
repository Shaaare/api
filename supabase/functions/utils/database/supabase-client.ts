import { SupabaseClient, User, createClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from './types/database.types.ts'
import { i18n } from 'npm:i18next@23.11.2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || ''
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || ''
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''

export const supabaseAnon = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY)

export const supabaseService = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

export const createUserClient = (req: Request): SupabaseClient<Database> | undefined => {
	const authHeader = req.headers.get('Authorization')
	if (!authHeader) return undefined
	return createClient<Database>(
		SUPABASE_URL,
		SUPABASE_ANON_KEY,
		{ global: { headers: { Authorization: authHeader } } },
	)
}

export const getAuthUser = async (supabase: SupabaseClient, req: Request, i18n?: i18n): Promise<User> => {
	const MSG_AUTH_FAILED = i18n ? i18n.t('user.auth-failed') : 'Authentication failed'

	const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '')
	const userResponse = await supabase.auth.getUser(jwt)
	const authUser = userResponse?.data?.user

	if (!userResponse) throw new Error(MSG_AUTH_FAILED)
	if (userResponse.error) throw userResponse.error
	if (!authUser) throw new Error(MSG_AUTH_FAILED)

	return authUser
}
