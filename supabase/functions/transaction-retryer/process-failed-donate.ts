import { TransactionReceipt } from 'npm:ethers@6.12.1'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.48.1'
import { Database } from '../utils/database/types/database.types.ts'
import { Logger } from '../utils/error/logger.ts'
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

	/** Update transaction */
	const { data: updateData, error: updateError } = await supabase
		.from('transaction')
		.update({ status: 'failed' })
		.eq('id', data.id)
		.select()
	if (updateError || !updateData || updateData.length === 0) throw new Error(`Update transaction ${data.id} has failed.`)
	logger.info(`Transaction ${data.id} with hash ${hash} updated with failed status.`)
}