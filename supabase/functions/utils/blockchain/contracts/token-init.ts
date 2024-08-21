import { isAddress, Wallet } from 'npm:ethers@6.12.1'
import { Logger } from '../../error/logger.ts'
import { supabaseService } from '../../database/supabase-client.ts'
import { initRelayerWallet } from '../relayers/init-relayer-wallet.ts'
import { ErrorCodes } from '../../error/codes.error.ts'
import { Token } from './token.ts'
import { formatEther } from 'npm:ethers@6.12.1'
import { formatUnits } from 'npm:ethers@6.12.1'
import { bigintToFloat } from '../functions/convertors.ts'
import { sendMail } from '../../functions/send-mail.ts'

const BLOCKCHAIN_BALANCE_NATIVE_WARNING = parseFloat(Deno.env.get('BLOCKCHAIN_BALANCE_NATIVE_WARNING') || '0.1')
const BLOCKCHAIN_BALANCE_TOKEN_WARNING = parseFloat(Deno.env.get('BLOCKCHAIN_BALANCE_TOKEN_WARNING') || '10000')
const BLOCKCHAIN_BALANCE_CHECK_TIME_INTERVAL = parseInt(Deno.env.get('BLOCKCHAIN_BALANCE_CHECK_TIME_INTERVAL') || '3600') * 1000 // 1 hour  by default
const BLOCKCHAIN_EMAIL_FROM = Deno.env.get('BLOCKCHAIN_EMAIL_FROM') || null
const BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_NATIVE_WARNING = Deno.env.get('BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_NATIVE_WARNING') || null
const BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_TOKEN_WARNING = Deno.env.get('BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_TOKEN_WARNING') || null
const BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE = Deno.env.get('BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE') || null
const CONTACT_EMAIL = Deno.env.get('CONTACT_EMAIL') || null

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
		const limit = Date.now() - BLOCKCHAIN_BALANCE_CHECK_TIME_INTERVAL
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
	if (!tokenData.is_enabled) throw new Error(`Token ${address}: is disabled.`)
	if (!tokenData.rpc) throw new Error(`Token ${address}: missing RPC.`)
	if (!tokenData.rpc.is_enabled) throw new Error(`Token ${address}: RPC with chain id ${tokenData.rpc.chain_id} is disabled.`)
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
				if (relayer_native_balance < BLOCKCHAIN_BALANCE_NATIVE_WARNING) {
					/** Log */
					logger.error(
						ErrorCodes.blockchain_balance_warning,
						`Relayer ${relayer.address} has low balance: ${formatEther(nativeBalance)} ${tokenData.rpc.native_token_symbol}`,
					)
					/** Email warning */
					if (!BLOCKCHAIN_EMAIL_FROM) logger.error(ErrorCodes.internal_server_error, 'Missing env value: BLOCKCHAIN_RELAYER_EMAIL_FROM')
					else if (!CONTACT_EMAIL) logger.error(ErrorCodes.internal_server_error, 'Missing env value: CONTACT_TEAM_EMAIL')
					else if (!BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_NATIVE_WARNING) logger.error(ErrorCodes.internal_server_error, 'Missing env value: BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_NATIVE_WARNING')
					else if (!BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE) logger.error(ErrorCodes.internal_server_error, 'Missing env value: BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE')
					else {
						/** HTML Message */
						const relayerAddress = relayer.address
						const balance = relayer_native_balance.toLocaleString()
						const symbol = tokenData.rpc.native_token_symbol
						const name = tokenData.rpc.chain_name || `On chain ${tokenData.rpc.chain_id.toString()}, the native token`
						const html = BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE
							.replace('{relayerAddress}', relayerAddress)
							.replace('{tokenBalance}', balance)
							.replace('{tokenSymbol}', symbol)
							.replace('{tokenName}', name)

						/** Send email */
						try {
							const emailResponse = await sendMail({
								from: BLOCKCHAIN_EMAIL_FROM,
								to: CONTACT_EMAIL,
								subject: BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_NATIVE_WARNING,
								html,
							})
							if (emailResponse) {
								const emailData = await emailResponse.json()
								logger.debug({ emailData })
								logger.success(`Email ${BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_NATIVE_WARNING} sent.`)
							}
						} catch (e) {
							logger.error(
								ErrorCodes.internal_server_error,
								`Error sending email relayer balance warning (${relayer.address}): ${e.message}`,
							)
						}
					}
				}

				/** Warning: Token (ERC20) */
				if (relayer_token_balance < BLOCKCHAIN_BALANCE_TOKEN_WARNING) {
					/** Log */
					logger.error(
						ErrorCodes.blockchain_balance_warning,
						`Relayer ${relayer.address} has low token balance: ${formatUnits(tokenBalance, tokenDecimals)}`,
					)
					/** Email warning */
					if (!BLOCKCHAIN_EMAIL_FROM) logger.error(ErrorCodes.internal_server_error, 'Missing env value: BLOCKCHAIN_RELAYER_EMAIL_FROM')
					else if (!BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_TOKEN_WARNING) logger.error(ErrorCodes.internal_server_error, 'Missing env value: BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_TOKEN_WARNING')
					else if (!BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE) logger.error(ErrorCodes.internal_server_error, 'Missing env value: BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE')
					else if (!CONTACT_EMAIL) logger.error(ErrorCodes.internal_server_error, 'Missing env value: CONTACT_TEAM_EMAIL')
					else {
						/** HTML Message */
						const relayerAddress = relayer.address
						const balance = formatUnits(tokenBalance, tokenDecimals)
						const symbol = tokenData.symbol
						const name = tokenData.name
						const html = BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE
							.replace('{relayerAddress}', relayerAddress)
							.replace('{tokenBalance}', balance)
							.replace('{tokenSymbol}', symbol)
							.replace('{tokenName}', name)

						/** Send email */
						try {
							const emailResponse = await sendMail({
								from: BLOCKCHAIN_EMAIL_FROM,
								to: CONTACT_EMAIL,
								subject: BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_TOKEN_WARNING,
								html,
							})
							if (emailResponse) {
								const emailData = await emailResponse.json()
								logger.debug({ emailData })
								logger.success(`Email "${BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_TOKEN_WARNING}" sent.`)
							}
						} catch (e) {
							logger.error(
								ErrorCodes.internal_server_error,
								`Error sending email relayer balance warning (${relayer.address}): ${e.message}`,
							)
						}
					}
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
			logger.info(`Token ${address} initialized.`)
		} catch (e) {
			logger.error(ErrorCodes.blockchain_initiate_failed, `Error initializing token ${address}: ${e.message}`)
		}
	}
	return token
}