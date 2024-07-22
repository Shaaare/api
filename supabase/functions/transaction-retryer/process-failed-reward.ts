import { TransactionReceipt, isAddress, parseEther } from 'npm:ethers@6.12.1'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../utils/database/types/database.types.ts'
import { Logger } from '../utils/error/logger.ts'
import { TransactionUpdate } from '../utils/types/common-types.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TransactionRecord } from '../utils/types/common-types.ts'
import { xkoRelayer } from '../utils/blockchain/relayers/xko-relayer.ts'
import { getTokenData, Token } from '../utils/blockchain/contracts/token.ts'

const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''

type FailedRewardParams = {
  data: TransactionRecord
  transaction: TransactionReceipt
	supabase: SupabaseClient<Database>
	logger: Logger
}

export const processFailedReward = async ({ data, transaction, supabase, logger }: FailedRewardParams) => {
	const { hash } = transaction

	/** Check before retry */
	const isReward = data.type.includes('reward')
	if (!isReward) throw new Error(`Transaction ${data.id} is not a reward.`)
	if (!transaction.hash) throw new Error(`Transaction ${hash} not found in blockchain.`)
	if (transaction.status !== 0) throw new Error(`Transaction ${hash} is not failed.`)
	if (!data.hash) throw new Error(`Transaction ${hash} not found in database.`)
	if (data.hash.toLowerCase() !== hash.toLowerCase()) throw new Error(`Transaction ${hash} not found in database.`)
	if (!data.amount || data.amount <= 0) throw new Error(`Transaction ${hash} amount is invalid.`)
	if (!data.to || !isAddress(data.to)) throw new Error(`Transaction ${hash} to address is invalid.`)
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
	const amountBigint = parseEther(data.amount.toString())
	const retryTx = await xko.transfer(xkoRelayer, data.to, amountBigint)
	if (!retryTx) {
		logger.warn(ErrorCodes.blockchain_tx_failed, `Error sending transaction to blockchain for ${data.type} with id: ${data.id}`)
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
		.eq('hash', hash)
		.select()
	if (updateResponse && updateResponse.error) logger.warn(ErrorCodes.db_update_failed, updateResponse.error)
	if (
		!updateResponse ||
    !updateResponse.data ||
    updateResponse.data.length === 0 ||
    updateResponse.error
	) throw new Error(`Update transaction with failed status has failed.`)

	logger.success(`Reward retry sent: ${retryTx.hash}`)
}
