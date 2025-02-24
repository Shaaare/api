import { TransactionRequest, TransactionResponse } from 'npm:ethers@6.12.1'
import { Logger } from '../../error/logger.ts'
import { GasStation } from './gas-station.ts'
import { supabaseService } from '../../database/supabase-client.ts'
import { initToken } from '../contracts/token-init.ts'
import { getTokenDataFromAddress } from './get-token.ts'
import { TransactionRecord } from '../../types/common-types.ts'

type FeeUpdateParams = {
	data: TransactionRecord
  transaction: TransactionResponse
	logger: Logger
}

export const feeUpdate = async ({ data, transaction, logger }: FeeUpdateParams): Promise<TransactionResponse> => {
	/** Transaction database data */
	if (!data) throw new Error(`'data' is not provided.`)
	if (!transaction) throw new Error(`'transaction' is not provided.`)
	if (!data.hash || data.hash.toLowerCase() !== transaction.hash.toLowerCase()) throw new Error(`Transaction hash mismatch.`)
	if (BigInt(data.chain_id) !== transaction.chainId) throw new Error(`Transaction chain id mismatch.`)
	const tx = data

	/** Initialize token */
	const { token, rpc, abi, relayer } = await getTokenDataFromAddress({ address: tx.contract_address, chainId: tx.chain_id, supabase: supabaseService, logger })
	const tokenContract = await initToken({ token, rpc, abi, relayer, logger })
	if (!tokenContract) throw new Error(`Token ${tx.contract_address} initialize failed.`)

	/** Estimate gas fee */
	const { maxFeePerGas, maxPriorityFeePerGas } = await GasStation.estimate({ url: tokenContract.gasStationUrl, provider: tokenContract.fallbackProvider, logger })
	if (!maxFeePerGas) throw new Error(`'maxFeePerGas' from gas station is undefined.`)
	if (!maxPriorityFeePerGas) throw new Error(`'maxPriorityFeePerGas' from gas station is undefined.`)

	/** Transaction with updated fees */
	const feeUp: TransactionRequest = {
		type: 2,
		maxFeePerGas,
		maxPriorityFeePerGas,
		from: transaction.from,
		to: transaction.from,
		value: transaction.value,
		data: transaction.data,
		chainId: transaction.chainId,
		nonce: transaction.nonce,
	}

	/** Send transaction with new fees */
	return tokenContract.relayer.sendTransaction(feeUp)
}