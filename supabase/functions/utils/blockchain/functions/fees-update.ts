import { Logger } from '../../error/logger.ts'
import { TransactionRequest, TransactionResponse } from 'npm:ethers@6.12.1'
import { GasStation } from './gas-station.ts'
import { supabaseService } from '../../database/supabase-client.ts'
import { initToken } from '../contracts/token-init.ts'

type FeeUpdateParams = {
  transaction: TransactionResponse
	logger: Logger
}

export const feeUpdate = async ({ transaction, logger }: FeeUpdateParams): Promise<TransactionResponse> => {

	const { maxFeePerGas, maxPriorityFeePerGas } = await GasStation.estimate(logger)
	if (!maxFeePerGas) throw new Error(`'maxFeePerGas' from gas station is undefined.`)
	if (!maxPriorityFeePerGas) throw new Error(`'maxPriorityFeePerGas' from gas station is undefined.`)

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

	/** Transaction database data */
	const { data, error } = await supabaseService.from('transaction').select('*').eq('hash', transaction.hash)
	if (error) throw new Error(`Transaction ${transaction.hash} not found in database.`)
	if (!data || data.length === 0) throw new Error(`Transaction ${transaction.hash} not found in database.`)
	const tx = data[0]

	/** Send transaction with new fees */
	const token = await initToken({ address: tx.contract_address, logger })
	return token.relayer.sendTransaction(feeUp)
}