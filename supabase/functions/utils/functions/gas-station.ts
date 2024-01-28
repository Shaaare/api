const BLOCKCHAIN_GAS_STATION_URL = Deno.env.get('BLOCKCHAIN_GAS_STATION_URL') || ''

type GasOptions = {
  maxFeePerGas?: number,
  maxPriorityFeePerGas?: number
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
	static async estimate(): Promise<GasOptions> {
		const gasOptions: GasOptions = {
			maxFeePerGas: undefined,
			maxPriorityFeePerGas: undefined,
		}
    
		/** Gas station request */
		try {
			const gasstationResponse = await fetch(BLOCKCHAIN_GAS_STATION_URL)
			const { fast } = await gasstationResponse.json() as GasStationResponse

			if (fast && fast.maxFee && fast.maxPriorityFee) {
				gasOptions.maxFeePerGas = fast.maxFee
				gasOptions.maxPriorityFeePerGas = fast.maxPriorityFee
			}

		} catch (error) {
			console.error(error)
		}

		return gasOptions
	}
}