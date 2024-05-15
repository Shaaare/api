import { parseUnits } from 'npm:ethers@6.12.1'
import { Logger } from '../../error/logger.ts'
import { ErrorCodes } from '../../error/codes.error.ts'
import { initFallbackProvider } from './init-fallback-provider.ts'

const BLOCKCHAIN_GAS_STATION_URL = Deno.env.get('BLOCKCHAIN_GAS_STATION_URL') || ''
const BLOCKCHAIN_GAS_SATION_FEE_MULTIPLICATOR = parseFloat(Deno.env.get('BLOCKCHAIN_GAS_SATION_FEE_MULTIPLICATOR') || '1')

type FeeData = {
  maxFeePerGas?: bigint,
  maxPriorityFeePerGas?: bigint
}

type GasValues = {
  maxPriorityFee: number,
  maxFee: number,
}

interface GasStationResponse {
  safeLow: GasValues,
  standard: GasValues,
  fast: GasValues,
  estimatedBaseFee: number,
  blockTime: number,
  blockNumber: number
}

export class GasStation {
	static async estimate(logger: Logger): Promise<FeeData> {
		const feeData: FeeData = {
			maxFeePerGas: undefined,
			maxPriorityFeePerGas: undefined,
		}

		/** Gas station request */
		try {
			const gasstationResponse = await fetch(BLOCKCHAIN_GAS_STATION_URL)
			const { fast } = await gasstationResponse.json() as GasStationResponse

			/** Fee data from gas station */
			if (fast && fast.maxFee && fast.maxPriorityFee) {
				/** Application of a multiplier coefficient */
				const maxFee = Math.floor(fast.maxFee * BLOCKCHAIN_GAS_SATION_FEE_MULTIPLICATOR)
				const maxPriorityFee = Math.floor(fast.maxPriorityFee * BLOCKCHAIN_GAS_SATION_FEE_MULTIPLICATOR)

				/** Convert values from Gwei to Wei */
				feeData.maxFeePerGas = parseUnits(maxFee.toString(), 'gwei')
				feeData.maxPriorityFeePerGas = parseUnits(maxPriorityFee.toString(), 'gwei')
			}
		} catch (error) {
			logger.warn(ErrorCodes.blockchain_gas_station_failed, error)
		}

		/** Rescue fee data from RPC */
		if (!feeData.maxFeePerGas || !feeData.maxPriorityFeePerGas) {
			try {
				const provider = initFallbackProvider()
				const data = await provider.getFeeData()
				if (data && data.maxFeePerGas && data.maxPriorityFeePerGas) {
					feeData.maxFeePerGas = data.maxFeePerGas
					feeData.maxPriorityFeePerGas = data.maxPriorityFeePerGas
				}
			} catch (e) {
				logger.error(ErrorCodes.blockchain_gas_station_failed, e)
			}
		}


		logger.debug({ feeData })
		return feeData
	}
}