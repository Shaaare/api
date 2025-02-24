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
import { RelayerRecord, RpcRecord, SmartContractAbiRecord, TokenRecord } from '../../types/common-types.ts'
import { isTimeLimitElapsed } from './utils/is-time-limit-elapsed.ts'

const BLOCKCHAIN_EMAIL_FROM = Deno.env.get('BLOCKCHAIN_EMAIL_FROM') || null
const BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_NATIVE_WARNING = Deno.env.get('BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_NATIVE_WARNING') || null
const BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_TOKEN_WARNING = Deno.env.get('BLOCKCHAIN_EMAIL_SUBJECT_RELAYER_BALANCE_TOKEN_WARNING') || null
const BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE = Deno.env.get('BLOCKCHAIN_EMAIL_HTML_LOW_RELAYER_BALANCE') || null
const CONTACT_EMAIL = Deno.env.get('CONTACT_EMAIL') || null

type InitTokenParams = {
	token: TokenRecord | null
	rpc: RpcRecord | null
	abi: SmartContractAbiRecord | null
	relayer: RelayerRecord | null
	logger: Logger
}

export const initToken = async ({ token, rpc, abi, relayer, logger }: InitTokenParams): Promise<Token | undefined> => {
	logger.debug(`Start init token ${token?.contract_address}...`)

	if (!token) throw new Error(`Token is not provided.`)
	if (!token.is_enabled) throw new Error(`Token ${token.contract_address}: is disabled.`)
	if (!rpc) throw new Error(`Token ${token.contract_address}: missing RPC.`)
	if (!rpc.is_enabled) throw new Error(`Token ${token.contract_address}: RPC with chain id ${rpc.chain_id} is disabled.`)
	if (!rpc.native_token_decimal_places) throw new Error(`Token ${token.contract_address}: missing RPC native token decimal places.`)
	if (!rpc.native_token_symbol) throw new Error(`Token ${token.contract_address}: missing RPC native token symbol.`)
	if (!abi) throw new Error(`Token ${token.contract_address}: missing ABI.`)
	if (!relayer) throw new Error(`Token ${token.contract_address}: missing relayer.`)
	if (!isAddress(relayer.address)) throw new Error(`Token ${token.contract_address}: Relayer address is invalid.`)

	let relayerWallet: Wallet | undefined
	try {
		relayerWallet = initRelayerWallet({ relayer, rpc })
	} catch (e) {
		logger.error(ErrorCodes.blockchain_initiate_failed, `Error initializing relayer for token ${relayer.address}: ${e.message}`)
	}
	if (!relayerWallet) throw new Error(`Error initializing relayer for token ${relayer.address}.`)

	let tokenContract: Token | undefined
	if (relayerWallet) {
		try {
			tokenContract = new Token({
				token,
				rpc,
				smartContractAbi: abi,
				relayer: relayerWallet,
				logger,
			})
			if (!tokenContract) throw new Error(`Error initializing token contract ${token.contract_address}.`)

			/** Check relayer balances */
			if (!token.relayer_last_check_balance || isTimeLimitElapsed(token.relayer_last_check_balance)) {
				const nativeBalance = await tokenContract.getNativeBalance(relayerWallet.address)
				const tokenBalance: bigint = await tokenContract.getTokenBalance(relayerWallet.address)
				const tokenDecimals: bigint = await tokenContract.decimals()

				/** Convert bigint to float */
				const relayer_native_balance = bigintToFloat(nativeBalance, BigInt(rpc.native_token_decimal_places))
				const relayer_token_balance = bigintToFloat(tokenBalance, tokenDecimals)

				/** Warning: native token (fees money) */
				if (token.relayer_native_balance_alert !== null && relayer_native_balance < token.relayer_native_balance_alert) {
					/** Log */
					logger.error(
						ErrorCodes.blockchain_balance_warning,
						`Relayer ${relayer.address} has low balance: ${formatEther(nativeBalance)} ${rpc.native_token_symbol}`,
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
						const symbol = rpc.native_token_symbol
						const name = rpc.chain_name || `On chain ${rpc.chain_id.toString()}, the native token`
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
				if (token.relayer_token_balance_alert !== null && relayer_token_balance < token.relayer_token_balance_alert) {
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
						const symbol = token.symbol
						const name = token.name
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
					.eq('id', token.id)
			}
			logger.debug(`Token ${token.contract_address} initialized.`)
		} catch (e) {
			logger.error(ErrorCodes.blockchain_initiate_failed, `Error initializing token ${token.contract_address}: ${e.message}`)
		}
	} else logger.error(ErrorCodes.blockchain_initiate_failed, `Error initializing relayer wallet ${relayer.address}.`)
	return tokenContract
}