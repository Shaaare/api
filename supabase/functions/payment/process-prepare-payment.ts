import { ethers, TypedDataDomain, TypedDataField } from 'npm:ethers@6.12.1'
import { floatToBigint } from '../utils/blockchain/functions/convertors.ts'
import { getTokenData, getTokenDataFromAddress } from '../utils/blockchain/functions/get-token.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { IPreparePaymentResponse } from './interfaces/prepare-payment-response.ts'
import { Token } from '../utils/blockchain/contracts/token.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'
import { UserRecord } from '../utils/types/common-types.ts'

const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const BLOCKCHAIN_CONTRACT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_CONTRACT_CHAIN_ID') || '0')

type ProcessPreparePaymentParams = {
  postId: number;
	user: UserRecord
	logger: Logger;
}

export const processPreparePayment = async ({ postId, user, logger }: ProcessPreparePaymentParams): Promise<IPreparePaymentResponse | null> => {
	let  responseData: IPreparePaymentResponse | null = null

	/** Params check */
	if (!postId) logger.fatalWarn(ErrorCodes.bad_request, 'postId is required.')
	else if (!user) logger.fatalWarn(ErrorCodes.bad_request, 'User is required.')
	else {

		/** Post with prompt */
		const { data: post, error: postError } = await supabaseService
			.from('post')
			.select('*, prompt(*)')
			.eq('id', postId)
			.single()
		if (postError) logger.fatalError(ErrorCodes.post_not_found, postError)
		else if (!post) logger.fatalWarn(ErrorCodes.post_not_found, `Post ${postId} not found.`)
		else {

			/** Check Prompt */
			const { prompt } = post
			if (!prompt) logger.fatalWarn(ErrorCodes.prompt_not_found, `Prompt not found for post ${postId}.`)
			else if (!prompt.reward_token) logger.fatalWarn(ErrorCodes.token_not_found, `Token not found for prompt ${prompt.id}.`)
			else if (!prompt.is_enabled) logger.fatalWarn(ErrorCodes.prompt_rejected, `Prompt ${post.prompt} is disabled.`)
			else if (!prompt.price) logger.fatalWarn(ErrorCodes.prompt_rejected, `Prompt ${post.prompt} price is not set.`)
			else {

				/** Token data */
				const { token, rpc, abi, relayer } = await getTokenData({ id: prompt.reward_token, supabase: supabaseService, logger })
				if (!token) logger.fatalWarn(ErrorCodes.token_not_found, `Token ${prompt.reward_token} not found.`)
				else if (!token.is_enabled) logger.fatalWarn(ErrorCodes.token_disabled, `Token ${prompt.reward_token} is disabled.`)
				else if (!rpc) logger.fatalWarn(ErrorCodes.rpc_not_found, `RPC not found for token ${prompt.reward_token}.`)
				else if (!rpc.is_enabled) logger.fatalWarn(ErrorCodes.rpc_not_active, `RPC ${token.rpc} is disabled.`)
				else if (!abi) logger.fatalWarn(ErrorCodes.abi_not_found, `ABI not found for token ${prompt.reward_token}.`)
				else if (!relayer) logger.fatalWarn(ErrorCodes.relayer_not_found, `Relayer not found for token ${prompt.reward_token}.`)
				else {

					/** User wallet */
					const { data: wallet, error: walletError } = await supabaseService
						.from('wallet')
						.select('*')
						.eq('user_id', user.id)
						.single()
					if (walletError) logger.fatalError(ErrorCodes.db_select_failed, walletError)
					else if (!wallet) logger.fatalWarn(ErrorCodes.wallet_not_found, `Wallet for user ${user.id} not found.`)
					else {

						/** Transaction params */
						const to = relayer.address
						const amount = floatToBigint(prompt.price, BigInt(18))
						logger.debug({ from: wallet.address, to, amount })

						/** Function signature */
						let functionSignature: string | undefined
						const abiInterface = new ethers.Interface(abi.abi)
						const transferFragment = abiInterface.getFunction('transfer')
						if (!transferFragment) logger.error(ErrorCodes.blockchain_failed, `Transfer function not found in ABI: ${abi.id}`)
						else {
							functionSignature = abiInterface.encodeFunctionData(transferFragment, [to, amount])
							logger.debug({ functionSignature })

							/** Payment token data */
							const { token: paymentToken, rpc: paymentRpc, abi: paymentAbi, relayer: paymentRelayer } = await getTokenDataFromAddress({
								address: BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase(),
								chainId: BLOCKCHAIN_CONTRACT_CHAIN_ID,
								supabase: supabaseService,
								logger,
							})
							if (!paymentToken) logger.fatalError(ErrorCodes.token_not_found, `Token ${BLOCKCHAIN_CONTRACT_ADDRESS} on chain ${BLOCKCHAIN_CONTRACT_CHAIN_ID} not found.`)
							else if (!paymentToken.is_enabled) logger.fatalError(ErrorCodes.token_disabled, `Token ${paymentToken.contract_address} is disabled.`)
							else if (!paymentRpc) logger.fatalError(ErrorCodes.rpc_not_found, `RPC not found for token ${paymentToken.contract_address}.`)
							else if (!paymentRpc.is_enabled) logger.fatalError(ErrorCodes.rpc_not_active, `RPC ${paymentRpc.id} is disabled.`)
							else if (!paymentAbi) logger.fatalError(ErrorCodes.abi_not_found, `ABI not found for token ${paymentToken.contract_address}.`)
							else if (!paymentRelayer) logger.fatalError(ErrorCodes.relayer_not_found, `Relayer not found for token ${paymentToken.contract_address}.`)
							else {
								/** Token Contract */
								const tokenContract = await initToken({ token: paymentToken, rpc: paymentRpc, abi: paymentAbi, relayer: paymentRelayer, logger })
								if (!tokenContract) logger.fatalError(ErrorCodes.blockchain_initiate_failed, `Error initializing token contract ${paymentToken.contract_address}.`)
								else {
									const tokenName = await tokenContract.name()
									const nonce = await tokenContract.getNonce(wallet.address)

									/** Meta-transaction data */
									const MetaTransactionType = [
										{ name: 'nonce', type: 'uint256' },
										{ name: 'from', type: 'address' },
										{ name: 'functionSignature', type: 'bytes' },
									]

									const domain: TypedDataDomain = {
										name: tokenName,
										version: Token.EIP712_VERSION,
										chainId: paymentRpc.chain_id,
										verifyingContract: paymentToken.contract_address,
									}

									const types: Record<string, TypedDataField[]> = {
										MetaTransaction: MetaTransactionType,
									}

									// eslint-disable-next-line @typescript-eslint/no-explicit-any
									const value: Record<string, any> = {
										nonce: nonce.toString(),
										from: wallet.address,
										functionSignature: functionSignature,
									}

									responseData = {
										from: wallet.address,
										nonce: parseInt(`${nonce.toString()}`),
										functionSignature,
										domain,
										types,
										value,
									}
								}
							}
						}
					}
				}
			}
		}
	}
	return responseData
}