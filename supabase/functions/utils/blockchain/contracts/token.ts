import { isAddress, TransactionResponse, FallbackProvider, Contract, Wallet } from 'npm:ethers@6.12.1'
import { XKOPolygon } from '../types/smart-contracts/index.ts'
import { GasStation } from '../functions/gas-station.ts'
import { Logger } from '../../error/logger.ts'
import { initFallbackProvider } from '../functions/init-fallback-provider.ts'
import { RpcRecord, SmartContractAbiRecord, TokenRecord } from '../../types/common-types.ts'
import { getGasStationUrl, getProviders } from '../functions/get-providers.ts'

type TokenParams = {
	token: TokenRecord
	rpc: RpcRecord
	smartContractAbi: SmartContractAbiRecord
	relayer: Wallet
	logger: Logger
}

export class Token {
	public readonly address: string
	public readonly gasStationUrl: string | undefined
	public readonly fallbackProvider: FallbackProvider
	public readonly relayer: Wallet
	private contract: XKOPolygon
	private logger: Logger
	private isMetaTransaction: boolean
	static EIP712_VERSION = '1'

	constructor({ token, rpc, relayer, smartContractAbi, logger }: TokenParams){
		if (!token || !token.contract_address) throw new Error('Missing contract address.')
		if (!rpc) throw new Error('Missing rpc.')
		if (!smartContractAbi || !smartContractAbi.abi) throw new Error('Missing abi.')
		if (!relayer) throw new Error('Missing relayer.')

		const providers = getProviders(rpc)
		if (providers.length === 0) throw new Error('Missing provider url.')

		this.address = token.contract_address
		this.isMetaTransaction = token.is_meta_transaction ? true : false
		this.fallbackProvider = initFallbackProvider({ providers, chainId: rpc.chain_id })
		if (rpc.gas_station_url) this.gasStationUrl = getGasStationUrl(rpc)
		this.contract = new Contract(
			token.contract_address,
			smartContractAbi.abi,
			this.fallbackProvider,
		) as unknown as XKOPolygon
		this.relayer = relayer
		this.logger = logger
	}

	decimals(): Promise<bigint> {
		return this.contract.decimals()
	}

	name(): Promise<string> {
		return this.contract.name()
	}

	symbol(): Promise<string> {
		return this.contract.symbol()
	}

	chainId(): Promise<bigint> {
		return this.fallbackProvider.getNetwork().then(network => network.chainId)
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

	getNativeBalance(address: string): Promise<bigint> {
		return this.fallbackProvider.getBalance(address)
	}

	getTokenBalance(address: string): Promise<bigint> {
		return this.contract.balanceOf(address)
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
		let { maxFeePerGas, maxPriorityFeePerGas } = await GasStation.estimate({ url: this.gasStationUrl, provider: this.fallbackProvider, logger: this.logger })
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
		if (!this.isMetaTransaction) throw new Error(`Meta transaction is not supported on contract: ${this.address}`)
		return this.contract.connect(from).executeMetaTransaction.estimateGas(signerAddress, functionSignature, sigR, sigS, sigV)
	}

	async executeMetaTransaction(signerAddress: string, functionSignature: string, sigR: string, sigS: string, sigV: bigint): Promise<TransactionResponse> {
		if (!this.isMetaTransaction) throw new Error(`Meta transaction is not supported on contract: ${this.address}`)
		if (!this.relayer) throw new Error('Missing relayer.')
		if (!isAddress(this.relayer.address)) throw new Error('Invalid relayer address.')
		if (!signerAddress) throw new Error('Missing signer address.')
		if (!isAddress(signerAddress)) throw new Error('Invalid signer address.')
		if (!functionSignature) throw new Error('Missing function signature.')
		if (!sigR) throw new Error('Missing sigR.')
		if (!sigS) throw new Error('Missing sigS.')
		if (!sigV) throw new Error('Missing sigV.')

		/** From = relayer wallet */
		const from: Wallet = this.relayer

		/** Estimate gas */
		let { maxFeePerGas, maxPriorityFeePerGas } = await GasStation.estimate({ url: this.gasStationUrl, provider: this.fallbackProvider, logger: this.logger })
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
