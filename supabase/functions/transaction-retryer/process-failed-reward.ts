import { TransactionReceipt, isAddress, parseEther } from 'npm:ethers@6.12.1'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../utils/database/types/database.types.ts'
import { Logger } from '../utils/error/logger.ts'
import { RelayerRecord, RpcRecord, SmartContractAbiRecord, TokenRecord, TransactionUpdate } from '../utils/types/common-types.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { TransactionRecord } from '../utils/types/common-types.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'

type FailedRewardParams = {
  data: TransactionRecord
  transaction: TransactionReceipt
	token: TokenRecord
	rpc: RpcRecord
	abi: SmartContractAbiRecord
	relayer: RelayerRecord
	supabase: SupabaseClient<Database>
	logger: Logger
}

export const processFailedReward = async ({
	data,
	transaction,
	supabase,
	token,
	rpc,
	abi,
	relayer,
	logger,
}: FailedRewardParams) => {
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
	if (!data.contract_address || !isAddress(data.contract_address))
		return logger.fatalError(ErrorCodes.internal_server_error, 'Invalid contract address.')

	/** Token Transfer */
	const tokenContract = await initToken({ token, rpc, abi, relayer, logger })
	if (!tokenContract) throw new Error(`Token contract ${data.contract_address} not found.`)
	const amountBigint = parseEther(data.amount.toString())
	const retryTx = await tokenContract.transfer(tokenContract.relayer, data.to, amountBigint)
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
