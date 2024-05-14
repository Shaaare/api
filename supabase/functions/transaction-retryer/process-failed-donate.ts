import { TransactionReceipt } from 'npm:ethers@6.11.1'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../utils/database/types/database.types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TransactionRecord } from '../utils/types/common-types.ts'

type FailedDonateParams = {
  data: TransactionRecord
  transaction: TransactionReceipt
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const processFailedDonate = async ({ data, transaction, supabase, logger }: FailedDonateParams) => {
	const { hash } = transaction

	/** Check before retry */
	if (data.type !== 'donation') throw new Error(`Transaction ${data.id} is not a donation.`)
	if (!transaction.hash) throw new Error(`Transaction ${hash} not found in blockchain.`)
	if (transaction.status !== 0) throw new Error(`Transaction ${hash} is not failed.`)
	if (!data.hash) throw new Error(`Transaction ${hash} not found in database.`)
	if (data.hash.toLowerCase() !== hash.toLowerCase()) throw new Error(`Transaction ${hash} not found in database.`)

	/** Delete transaction */
	const updateResponse = await supabase
		.from('transaction')
		.delete()
		.eq('id', data.id)
		.select()
	if (updateResponse && updateResponse.error) logger.warn(ErrorCodes.db_delete_failed, updateResponse.error)
	if (
		!updateResponse ||
    !updateResponse.data ||
    updateResponse.data.length === 0 ||
    updateResponse.error
	) throw new Error(`Delete transaction ${data.id} has failed.`)

	logger.success(`Transaction ${data.id} with hash ${hash} has been deleted.`)
}