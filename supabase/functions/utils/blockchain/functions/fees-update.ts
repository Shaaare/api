import { Logger } from '../../error/logger.ts'
import { TransactionRequest, TransactionResponse } from 'npm:ethers@6.12.1'
import { GasStation } from '../../functions/gas-station.ts'
import { xkoRelayer } from '../relayers/xko-relayer.ts'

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

	return xkoRelayer.sendTransaction(feeUp)
}