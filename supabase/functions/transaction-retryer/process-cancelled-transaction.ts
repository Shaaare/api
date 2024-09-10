import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../utils/database/types/database.types.ts'
import { Logger } from '../utils/error/logger.ts'
import { TransactionRecord } from '../utils/types/common-types.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TransactionUpdate } from '../utils/types/common-types.ts'
import { parseEther, isAddress } from 'npm:ethers@6.12.1'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'
import { getTokenDataFromAddress } from '../utils/blockchain/functions/get-token.ts'

const RESCUE_PENDING_TIME = 30 * 24 * 60 * 60
const BLOCKCHAIN_SAFE_PENDING_TIME = parseInt(Deno.env.get('BLOCKCHAIN_SAFE_PENDING_TIME') || RESCUE_PENDING_TIME.toString())

type FailedCancelledParams = {
  data: TransactionRecord
	supabase: SupabaseClient<Database>
	logger: Logger
}

const processCancelledReward = async ({ data, supabase, logger }: FailedCancelledParams) => {
	const { id, type, to, amount, contract_address, chain_id } = data

	/** Check before retry */
	const isReward = type.includes('reward')
	if (!isReward) throw new Error(`Transaction ${id} is not a reward.`)
	if (!amount || amount <= 0) throw new Error(`Transaction ${id} amount is invalid.`)
	if (!to || !isAddress(to)) throw new Error(`Transaction ${id} to address is invalid.`)
	if (!contract_address || !isAddress(contract_address))
		return logger.fatalError(ErrorCodes.internal_server_error, 'Invalid contract address.')

	/** Token Transfer */
	const { token, rpc, abi, relayer } = await getTokenDataFromAddress({ address: contract_address, chainId: chain_id, supabase, logger })
	const tokenContract = await initToken({ token, rpc, abi, relayer, logger })
	if (!tokenContract) throw new Error(`Token contract ${contract_address} not found.`)
	const amountBigint = parseEther(amount.toString())
	const retryTx = await tokenContract.transfer(tokenContract.relayer, to, amountBigint)
	if (!retryTx) {
		logger.warn(ErrorCodes.blockchain_tx_failed, `Error sending transaction to blockchain for ${type} with id: ${id}`)
		throw new Error(`Resend reward has failed.`)
	}

	/** Data to be updated */
	const newValues: TransactionUpdate = {
		hash: retryTx.hash.toLowerCase(),
		status: 'pending',
	}

	/** Update */
	const updateResponse = await supabase
		.from('transaction')
		.update(newValues)
		.eq('id', id)
		.select()
	if (updateResponse && updateResponse.error) logger.warn(ErrorCodes.db_update_failed, updateResponse.error)
	if (
		!updateResponse ||
    !updateResponse.data ||
    updateResponse.data.length === 0 ||
    updateResponse.error
	) throw new Error(`Update transaction with failed status has failed.`)

	logger.success(`Reward (${data.type}) of transaction ${data.id} | Retry sent: ${retryTx.hash}`)
}

type ProcessCancelledParams = {
  data: TransactionRecord
	supabase: SupabaseClient<Database>
	logger: Logger
}

export const processCancelledTransaction = async ({ data, supabase, logger }: ProcessCancelledParams): Promise<void> => {
	const { id, hash, sent_at, type } = data

	const sentAt = new Date(sent_at)
	const time_pending_limit = new Date(Date.now() - BLOCKCHAIN_SAFE_PENDING_TIME * 1000)
	const isExceededTimeLimit = sentAt < time_pending_limit
	logger.debug({ isExceededTimeLimit })

	if (isExceededTimeLimit) {
		/** is reward failed */
		if (
			type === 'reward_kyc' ||
      type === 'reward_post' ||
      type === 'reward_profile_pic'
		) {
			try {
				await processCancelledReward({ data, supabase, logger })
			} catch (e) {
				logger.error(ErrorCodes.reward_retry_failed, e)
				throw new Error(`Resend cancelled reward ${id} has failed.`)
			}
		}

		/** if donate failed */
		else if (type === 'donation') {
			/** Delete transaction */
			const updateResponse = await supabase
				.from('transaction')
				.delete()
				.eq('id', id)
				.select()
			if (updateResponse && updateResponse.error) logger.warn(ErrorCodes.db_delete_failed, updateResponse.error)
			if (
				!updateResponse ||
				!updateResponse.data ||
				updateResponse.data.length === 0 ||
				updateResponse.error
			) throw new Error(`Delete transaction ${data.id} has failed.`)

			logger.success(`Transaction ${type} with id ${id} and hash ${hash} has been deleted.`)
		}
		/** not implemented */
		else logger.error(ErrorCodes.transaction_type_not_implemented, `Type ${type} is not implemented.`)
	}
}
