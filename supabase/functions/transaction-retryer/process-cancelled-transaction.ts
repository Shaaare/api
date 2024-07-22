import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../utils/database/types/database.types.ts'
import { Logger } from '../utils/error/logger.ts'
import { TransactionRecord } from '../utils/types/common-types.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TransactionUpdate } from '../utils/types/common-types.ts'
import { parseEther, isAddress } from 'npm:ethers@6.12.1'
import { xkoRelayer } from '../utils/blockchain/relayers/xko-relayer.ts'
import { getTokenData, Token } from '../utils/blockchain/contracts/token.ts'

const RESCUE_PENDING_TIME = 30 * 24 * 60 * 60
const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const BLOCKCHAIN_SAFE_PENDING_TIME = parseInt(Deno.env.get('BLOCKCHAIN_SAFE_PENDING_TIME') || RESCUE_PENDING_TIME.toString())

type FailedCancelledParams = {
  data: TransactionRecord
	supabase: SupabaseClient<Database>
	logger: Logger
}

const processCancelledReward = async ({ data, supabase, logger }: FailedCancelledParams) => {
	const { id, type, to, amount } = data

	/** Check before retry */
	const isReward = data.type.includes('reward')
	if (!isReward) throw new Error(`Transaction ${data.id} is not a reward.`)
	if (!amount || amount <= 0) throw new Error(`Transaction ${id} amount is invalid.`)
	if (!to || !isAddress(to)) throw new Error(`Transaction ${id} to address is invalid.`)
	if (!BLOCKCHAIN_CONTRACT_ADDRESS || !isAddress(BLOCKCHAIN_CONTRACT_ADDRESS))
		return logger.fatalError(ErrorCodes.internal_server_error, 'Invalid contract address.')

	/** XKO Transfer */
	const tokenData = await getTokenData(BLOCKCHAIN_CONTRACT_ADDRESS)
	if (!tokenData) return logger.fatalError(ErrorCodes.token_not_found, `${BLOCKCHAIN_CONTRACT_ADDRESS} not found in database.`)
	const xko = new Token({
		token: tokenData,
		rpc: tokenData.rpc,
		smartContractAbi: tokenData.smart_contract_abi,
		logger,
	})
	const amountBigint = parseEther(amount.toString())
	const retryTx = await xko.transfer(xkoRelayer, to, amountBigint)
	if (!retryTx) {
		logger.warn(ErrorCodes.blockchain_tx_failed, `Error sending transaction to blockchain for ${type} with id: ${id}`)
		throw new Error(`Resend reward has failed.`)
	}

	/** Data to be updated */
	const newValues: TransactionUpdate = {
		hash: retryTx.hash.toLowerCase(),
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
