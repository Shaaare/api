import { TransactionRequest } from 'npm:ethers@6.12.1'
import { Logger } from '../../error/logger.ts'
import { GasStation } from './gas-station.ts'
import { getTransactionInfo } from './get-transaction-info.ts'
import { TransactionRecord } from '../../types/common-types.ts'
import { initToken } from '../contracts/token-init.ts'

type FeesUpParams = {
  data: TransactionRecord
  logger: Logger
}

export const cancelTx = async ({ data, logger }: FeesUpParams): Promise<void> => {
	const { hash } = data
	if (!hash || hash === '') throw new Error(`'hash' is required.`)
	let maxFeePerGas: bigint | undefined
	let maxPriorityFeePerGas: bigint | undefined

	const transaction = await getTransactionInfo(hash)
	if (!transaction) throw new Error(`Transaction ${hash} not found on blockchain.`)
	if (transaction.blockHash) throw new Error(`Transaction ${hash} is already minted.`)

	const token = await initToken({ address: data.contract_address, logger })
	if (!token) throw new Error(`Token ${data.contract_address} initialize failed.`)

	const feeData = await GasStation.estimate({ url: token.gasStationUrl, provider: token.provider, logger })
	if (!feeData.maxFeePerGas) throw new Error(`'maxFeePerGas' from gas station is undefined.`)
	if (!feeData.maxPriorityFeePerGas) throw new Error(`'maxPriorityFeePerGas' from gas station is undefined.`)

	/** If tx fee > estimated fee */
	if (transaction.maxFeePerGas && transaction.maxFeePerGas >= feeData.maxFeePerGas) {
		maxFeePerGas = transaction.maxFeePerGas * BigInt(2)
	}
	if (transaction.maxPriorityFeePerGas && transaction.maxPriorityFeePerGas >= feeData.maxPriorityFeePerGas) {
		maxPriorityFeePerGas = transaction.maxPriorityFeePerGas * BigInt(2)
	}

	if (!maxFeePerGas) maxFeePerGas = feeData.maxFeePerGas
	if (!maxPriorityFeePerGas) maxPriorityFeePerGas = feeData.maxPriorityFeePerGas

	const cancelRequest: TransactionRequest = {
		type: 2,
		maxFeePerGas,
		maxPriorityFeePerGas,
		from: transaction.from,
		to: transaction.from,
		data: '0x',
		chainId: transaction.chainId,
		nonce: transaction.nonce,
	}

	const cancelTx = await token.relayer.sendTransaction(cancelRequest)
	if (!cancelTx) throw new Error(`Cancel transaction has failed.`)
	logger.success({ cancelTx })
}
