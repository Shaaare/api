import { isAddress, TransactionResponse, FallbackProvider, Contract, Wallet } from 'npm:ethers@6.12.1'
import { XKOPolygon } from '../types/smart-contracts/index.ts'
import { GasStation } from '../functions/gas-station.ts'
import { Logger } from '../../error/logger.ts'
import { initFallbackProvider } from '../functions/init-fallback-provider.ts'
import { RpcRecord, SmartContractAbiRecord, TokenRecord } from '../../types/common-types.ts'
import { supabaseService } from '../../database/supabase-client.ts'

export const getTokenData = async (address: string) => {
	if (!address || !isAddress(address)) throw new Error('Invalid address.')
	const { data: tokenData, error: tokenError } = await supabaseService
		.from('token')
		.select('*, rpc!inner(*), smart_contract_abi!inner(*)')
		.eq('contract_address', address)
		.eq('rpc.id', 'token.rpc')
		.eq('smart_contract_abi.id', 'token.abi')
	if (tokenError) throw new Error(tokenError.message)
	if (!tokenData || tokenData.length === 0) throw new Error('Token not found.')
	return tokenData[0] || null
}

export const getProviders = (rpc: RpcRecord): string[] => {
	const providers: string[] = []
	if (rpc && rpc.url) providers.push(rpc.url)
	if (rpc && rpc.url_fallback_1) providers.push(rpc.url_fallback_1)
	if (rpc && rpc.url_fallback_2) providers.push(rpc.url_fallback_2)
	return providers
}

type TokenParams = {
	token: TokenRecord
	rpc: RpcRecord
	smartContractAbi: SmartContractAbiRecord
	logger: Logger
}

export class Token {
	static EIP712_VERSION = '1'
	private logger: Logger
	private contract: XKOPolygon
	private metaTransaction: boolean
	private provider: FallbackProvider
	public readonly address: string

	constructor({ token, rpc, smartContractAbi, logger }: TokenParams){
		if (!token || !token.contract_address) throw new Error('Missing contract address.')
		if (!rpc) throw new Error('Missing rpc.')
		if (!smartContractAbi || !smartContractAbi.abi) throw new Error('Missing abi.')

		const providers = getProviders(rpc)
		if (providers.length === 0) throw new Error('Missing provider url.')

		this.address = token.contract_address
		this.metaTransaction = token.meta_transaction ? true : false
		this.provider = initFallbackProvider({ providers })
		this.contract = new Contract(
			token.contract_address,
			smartContractAbi.abi,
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
		if (!this.metaTransaction) throw new Error(`Meta transaction is not supported on contract: ${this.address}`)
		return this.contract.connect(from).executeMetaTransaction.estimateGas(signerAddress, functionSignature, sigR, sigS, sigV)
	}

	async executeMetaTransaction(from: Wallet, signerAddress: string, functionSignature: string, sigR: string, sigS: string, sigV: bigint): Promise<TransactionResponse> {
		if (!this.metaTransaction) throw new Error(`Meta transaction is not supported on contract: ${this.address}`)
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