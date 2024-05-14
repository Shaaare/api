import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../../database/types/database.types.ts'
import { Logger } from '../../error/logger.ts'
import { ErrorCodes } from '../../error/codes.error.ts'

export const getUserWallet = async (user_id: number, supabase: SupabaseClient<Database>, logger?: Logger): Promise<Database['public']['Tables']['wallet']['Row'] | null> => {
	const walletResponse = await supabase
		.from('wallet')
		.select('*')
		.eq('user_id', user_id)
		.single()
	if (logger && walletResponse && walletResponse.error) logger.error(ErrorCodes.blockchain_wallet_not_found, walletResponse.error)
	if (!walletResponse || walletResponse.error) return null
	return walletResponse.data
}