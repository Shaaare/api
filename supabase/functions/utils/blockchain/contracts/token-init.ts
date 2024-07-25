import { isAddress, Wallet } from 'npm:ethers@6.12.1'
import { Logger } from '../../error/logger.ts'
import { supabaseService } from '../../database/supabase-client.ts'
import { initRelayerWallet } from '../relayers/xko-relayer.ts'
import { ErrorCodes } from '../../error/codes.error.ts'
import { Token } from './token.ts'
import { formatEther } from 'npm:ethers@6.12.1'
import { formatUnits } from 'npm:ethers@6.12.1'
import { bigintToFloat } from '../functions/convertors.ts'

const BLOCKCHAIN_BALANCE_WARNING = 1.0
const BLOCKCHAIN_TOKEN_BALANCE_WARNING = 10.0
const BLOCKCHAIN_INTERVAL_CHECK_BALANCE = 60 * 60 * 1000 // 1 hour

const getTokenData = async (address: string) => {
	if (!address || !isAddress(address)) throw new Error('Invalid address.')
	try {
		const { data: tokenData, error: tokenError } = await supabaseService
			.from('token')
			.select('*, rpc(*), smart_contract_abi(*), relayer(*)')
			.eq('contract_address', address.toLowerCase())
		if (tokenError) throw new Error(tokenError.message)
		if (!tokenData || tokenData.length === 0) throw new Error('Token not found.')
		return tokenData[0] || null
	} catch (e) {
		throw new Error(`Error getting token data: ${e.message}`)
	}
}

const isTimeLimitElapsed = (lastCheckDate: string) => {
	let isTrue = false
	if (!lastCheckDate) isTrue = true
	else {
		const lastCheck = new Date(lastCheckDate).getTime()
		const limit = Date.now() - BLOCKCHAIN_INTERVAL_CHECK_BALANCE
		isTrue = lastCheck < limit
	}
	return isTrue
}

type InitTokenParams = {
	address: string
	logger: Logger
}

export const initToken = async ({ address, logger }: InitTokenParams) => {
	logger.info(`Init token ${address}...`)
	let token: Token | undefined
	let relayer: Wallet | undefined

	const tokenData = await getTokenData(address)
	logger.debug({ tokenData })
	if (!tokenData) throw new Error(`Token ${address}: not found.`)
	if (!tokenData.enabled) throw new Error(`Token ${address}: is disabled.`)
	if (!tokenData.rpc) throw new Error(`Token ${address}: missing RPC.`)
	if (!tokenData.rpc.enabled) throw new Error(`Token ${address}: RPC with chain id ${tokenData.rpc.chain_id} is disabled.`)
	if (!tokenData.rpc.native_token_decimal) throw new Error(`Token ${address}: missing RPC native token decimal.`)
	if (!tokenData.rpc.native_token_symbol) throw new Error(`Token ${address}: missing RPC native token symbol.`)
	if (!tokenData.smart_contract_abi) throw new Error(`Token ${address}: missing ABI.`)
	if (!tokenData.relayer) throw new Error(`Token ${address}: missing relayer.`)
	if (!isAddress(tokenData.relayer.address)) throw new Error(`Token ${address}: Relayer address is invalid.`)

	try {
		relayer = initRelayerWallet({ relayer: tokenData.relayer, rpc: tokenData.rpc })
	} catch (e) {
		logger.error(ErrorCodes.blockchain_initiate_failed, `Error initializing relayer for token ${address}: ${e.message}`)
	}

	if (relayer) {
		try {
			token = new Token({
				token: tokenData,
				rpc: tokenData.rpc,
				smartContractAbi: tokenData.smart_contract_abi,
				relayer,
				logger,
			})
			if (!token) throw new Error(`Error initializing token contract ${tokenData.contract_address}.`)

			/** Check relayer balances */
			const { relayer_last_check_balance } = tokenData
			if (!relayer_last_check_balance || isTimeLimitElapsed(relayer_last_check_balance)) {
				const nativeBalance = await token.getNativeBalance(relayer.address)
				const tokenBalance: bigint = await token.getTokenBalance(relayer.address)
				const tokenDecimals: bigint = await token.decimals()

				/** Convert bigint to float */
				const relayer_native_balance = bigintToFloat(nativeBalance, BigInt(tokenData.rpc.native_token_decimal))
				const relayer_token_balance = bigintToFloat(tokenBalance, tokenDecimals)

				/** Warning: native token (fees money) */
				if (relayer_native_balance < BLOCKCHAIN_BALANCE_WARNING) {
					logger.warn(
						ErrorCodes.blockchain_balance_warning,
						`Relayer ${relayer.address} has low balance: ${formatEther(nativeBalance)} ${tokenData.rpc.native_token_symbol}`,
					)
				}

				/** Warning: Token (ERC20) */
				if (relayer_token_balance < BLOCKCHAIN_TOKEN_BALANCE_WARNING) {
					logger.warn(ErrorCodes.blockchain_balance_warning, `Relayer ${relayer.address} has low token balance: ${formatUnits(tokenBalance, tokenDecimals)}`)
				}

				/** Update relayer balance in database */
				await supabaseService
					.from('token')
					.update({
						relayer_last_check_balance: new Date().toISOString(),
						relayer_native_balance,
						relayer_token_balance,
					})
					.eq('contract_address', address.toLowerCase())
			}
			logger.success(`Token ${address} initialized.`)
		} catch (e) {
			logger.error(ErrorCodes.blockchain_initiate_failed, `Error initializing token ${address}: ${e.message}`)
		}
	}
	return token
}