import { parseUnits } from 'npm:ethers@6.12.1'
import { Logger } from '../error/logger.ts'
import { ErrorCodes } from '../error/codes.error.ts'

const BLOCKCHAIN_GAS_STATION_URL = Deno.env.get('BLOCKCHAIN_GAS_STATION_URL') || ''
const BLOCKCHAIN_GAS_SATION_FEE_MULTIPLICATOR = parseFloat(Deno.env.get('BLOCKCHAIN_GAS_SATION_FEE_MULTIPLICATOR') || '1')

type GasOptions = {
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
	static async estimate(logger: Logger): Promise<GasOptions> {
		const gasOptions: GasOptions = {
			maxFeePerGas: undefined,
			maxPriorityFeePerGas: undefined,
		}

		/** Gas station request */
		try {
			const gasstationResponse = await fetch(BLOCKCHAIN_GAS_STATION_URL)
			const { fast } = await gasstationResponse.json() as GasStationResponse

			if (fast && fast.maxFee && fast.maxPriorityFee) {
				/** Application of a multiplier coefficient */
				const maxFee = Math.floor(fast.maxFee * BLOCKCHAIN_GAS_SATION_FEE_MULTIPLICATOR)
				const maxPriorityFee = Math.floor(fast.maxPriorityFee * BLOCKCHAIN_GAS_SATION_FEE_MULTIPLICATOR)

				/** Convert values from Gwei to Wei */
				gasOptions.maxFeePerGas = parseUnits(maxFee.toString(), 'gwei')
				gasOptions.maxPriorityFeePerGas = parseUnits(maxPriorityFee.toString(), 'gwei')
			}

		} catch (error) {
			logger.error(ErrorCodes.blockchain_gas_station_failed, error)
		}

		return gasOptions
	}
}