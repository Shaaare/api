import { SupabaseClient, createClient } from 'npm:@supabase/supabase-js@2.39.2'
import { Database } from './types/database.types.ts'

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
		{ global: { headers: { Authorization: authHeader } } }
	)
}
