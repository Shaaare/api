import { isAddress, TransactionResponse, FallbackProvider, Contract, Wallet } from 'npm:ethers@6.12.1'
import { XKOPolygon } from '../types/smart-contracts/index.ts'
import ERC20Artifact from '../artifacts/XKOPolygon.sol/XKOPolygon.json' with { type: 'json' }
import { GasStation } from '../functions/gas-station.ts'
import { Logger } from '../../error/logger.ts'
import { initFallbackProvider } from '../functions/init-fallback-provider.ts'

// const BLOCKCHAIN_MATIC_PROVIDER_URI = Deno.env.get('BLOCKCHAIN_MATIC_PROVIDER_URI') || ''
const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''

export class XKOContract {
	static EIP721_VERSION = '1'
	private logger: Logger
	private contract: XKOPolygon
	private provider: FallbackProvider
	public readonly address: string = BLOCKCHAIN_CONTRACT_ADDRESS
	constructor(logger: Logger){
		this.provider = initFallbackProvider()
		this.contract = new Contract(
			BLOCKCHAIN_CONTRACT_ADDRESS,
			ERC20Artifact.abi,
			this.provider,
		) as unknown as XKOPolygon
		this.logger = logger
	}

	name(): Promise<string> {
		return this.contract.name()
	}

	symbol(): Promise<string> {
		return this.contract.symbol()
	}

	chainId(): Promise<bigint> {
		return this.provider.getNetwork().then(network => network.chainId)
	}

	balanceOf(address: string): Promise<bigint> {
		if (!address) throw new Error('Missing address.')
		if (!isAddress(address)) throw new Error('Invalid address.')

		return this.contract.balanceOf(address)
	}

	getNonce(address: string): Promise<bigint> {
		if (!address) throw new Error('Missing address.')
		if (!isAddress(address)) throw new Error('Invalid address.')

		return this.contract.getNonce(address)
	}

	private transferEstimateGas(from: Wallet, to: string, amount: bigint): Promise<bigint> {
		return this.contract.connect(from).transfer.estimateGas(to, amount)
	}

	async transfer(from: Wallet, to: string, amount: bigint): Promise<TransactionResponse> {
		if (!from) throw new Error('Missing from address.')
		if (!isAddress(from.address)) throw new Error('Invalid from address.')
		if (!to) throw new Error('Missing to address.')
		if (!isAddress(to)) throw new Error('Invalid to address.')
		if (!amount) throw new Error('Missing amount.')

		/** Estimate gas */
		let { maxFeePerGas, maxPriorityFeePerGas } = await GasStation.estimate(this.logger)
		if (!maxFeePerGas || !maxPriorityFeePerGas) {
			const estimatedGas = await this.transferEstimateGas(from, to, amount)
			maxFeePerGas = estimatedGas
			maxPriorityFeePerGas = estimatedGas
		}
		if (this.logger) this.logger.debug({ from: from.address, to, amount, maxFeePerGas, maxPriorityFeePerGas })

		/** Transfer */
		return this.contract.connect(from).transfer(to, amount, {
			maxFeePerGas,
			maxPriorityFeePerGas,
		})
	}

	private executeMetaTransactionEstimateGas(from: Wallet, signerAddress: string, functionSignature: string, sigR: string, sigS: string, sigV: bigint): Promise<bigint> {
		return this.contract.connect(from).executeMetaTransaction.estimateGas(signerAddress, functionSignature, sigR, sigS, sigV)
	}

	async executeMetaTransaction(from: Wallet, signerAddress: string, functionSignature: string, sigR: string, sigS: string, sigV: bigint): Promise<TransactionResponse> {
		if (!from) throw new Error('Missing from address.')
		if (!isAddress(from.address)) throw new Error('Invalid from address.')
		if (!signerAddress) throw new Error('Missing signer address.')
		if (!isAddress(signerAddress)) throw new Error('Invalid signer address.')
		if (!functionSignature) throw new Error('Missing function signature.')
		if (!sigR) throw new Error('Missing sigR.')
		if (!sigS) throw new Error('Missing sigS.')
		if (!sigV) throw new Error('Missing sigV.')

		/** Estimate gas */
		let { maxFeePerGas, maxPriorityFeePerGas } = await GasStation.estimate(this.logger)
		if (!maxFeePerGas || !maxPriorityFeePerGas) {
			const estimatedGas = await this.executeMetaTransactionEstimateGas(from, signerAddress, functionSignature, sigR, sigS, sigV)
			maxFeePerGas = estimatedGas
			maxPriorityFeePerGas = estimatedGas
		}

		/** Execute meta transaction */
		return this.contract.connect(from).executeMetaTransaction(signerAddress, functionSignature, sigR, sigS, sigV, {
			maxFeePerGas,
			maxPriorityFeePerGas,
		})
	}
}