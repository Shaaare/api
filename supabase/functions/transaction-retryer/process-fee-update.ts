import { TransactionResponse } from 'npm:ethers@6.12.1'
import { feeUpdate } from '../utils/blockchain/functions/fees-update.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../utils/database/types/database.types.ts'
import { Logger } from '../utils/error/logger.ts'
import { TransactionRecord } from '../utils/types/common-types.ts'

type FeeUpdateParams = {
	data: TransactionRecord
  transaction: TransactionResponse
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const processFeeUpdate = async ({ data, transaction, supabase, logger }: FeeUpdateParams): Promise<void> => {
	const txUpdated = await feeUpdate({ data, transaction, logger })
	if (txUpdated.hash) {
		const response = await supabase
			.from('transaction')
			.update({
				hash: txUpdated.hash,
			})
			.match({ hash: transaction.hash.toLowerCase() })
			.select()
		if (response && response.error) logger.error(ErrorCodes.transaction_update_failed, response.error)
		if (!response || !response.data || response.data.length === 0 || response.error) throw new Error(`Failed to update transaction ${transaction.hash} with new hash ${txUpdated.hash}.`)
		logger.success(`Transaction ${transaction.hash} fee updated: ${txUpdated.hash}`)
	}
}