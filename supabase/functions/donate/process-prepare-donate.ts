import { ethers, TypedDataDomain, TypedDataField } from 'npm:ethers@6.12.1'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { getTokenDataFromAddress } from '../utils/blockchain/functions/get-token.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'

import { IPrepareDonateResponse } from './interfaces/prepare-donate-response.ts'
import { floatToBigint } from '../utils/blockchain/functions/convertors.ts'
import { Token } from '../utils/blockchain/contracts/token.ts'


const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const BLOCKCHAIN_CONTRACT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_CONTRACT_CHAIN_ID') || '0')

interface ProcessPrepareDonateParams {
	postId: number
	amount: number
  user: UserRecord
  logger: Logger
}

export const processPrepareDonate = async ({
	postId,
	amount: amountEntry,
	user,
	logger,
}: ProcessPrepareDonateParams): Promise<IPrepareDonateResponse | null> => {
	let  responseData: IPrepareDonateResponse | null = null

	/** Params check */
	if (!postId) logger.error(ErrorCodes.bad_request, 'postId is required.')
	else if (!user) logger.error(ErrorCodes.bad_request, 'User is required.')
	else if (!amountEntry) logger.error(ErrorCodes.bad_request, 'Amount is required.')
	else {

		/** User wallet */
		const { data: wallet, error: walletError } = await supabaseService
			.from('wallet')
			.select('*')
			.eq('user_id', user.id)
			.single()
		if (walletError) logger.error(ErrorCodes.db_select_failed, walletError)
		else if (!wallet) logger.error(ErrorCodes.wallet_not_found, `Wallet for user ${user.id} not found.`)
		else {

			/** Post owner */
			const { data: post, error: postError } = await supabaseService
				.from('post')
				.select('user_id')
				.eq('id', postId)
				.single()
			if (postError) logger.error(ErrorCodes.db_select_failed, postError)
			else if (post) {

				/** Owner wallet */
				const { data: ownerWallet, error: ownerWalletError } = await supabaseService
					.from('wallet')
					.select('*')
					.eq('user_id', post.user_id)
					.single()
				if (ownerWalletError) logger.error(ErrorCodes.db_select_failed, ownerWalletError)
				else if (!ownerWallet) logger.error(ErrorCodes.wallet_not_found, `Wallet for user ${post.user_id} not found.`)
				else {

					/** Payment token data */
					const { token: donateToken, rpc: donateRpc, abi: donateAbi, relayer: donateRelayer } = await getTokenDataFromAddress({
						address: BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase(),
						chainId: BLOCKCHAIN_CONTRACT_CHAIN_ID,
						supabase: supabaseService,
						logger,
					})
					if (!donateToken) logger.fatalError(ErrorCodes.token_not_found, `Token ${BLOCKCHAIN_CONTRACT_ADDRESS} on chain ${BLOCKCHAIN_CONTRACT_CHAIN_ID} not found.`)
					else if (!donateToken.is_enabled) logger.fatalError(ErrorCodes.token_disabled, `Token ${donateToken.contract_address} is disabled.`)
					else if (!donateRpc) logger.fatalError(ErrorCodes.rpc_not_found, `RPC not found for token ${donateToken.contract_address}.`)
					else if (!donateRpc.is_enabled) logger.fatalError(ErrorCodes.rpc_not_active, `RPC ${donateRpc.id} is disabled.`)
					else if (!donateAbi) logger.fatalError(ErrorCodes.abi_not_found, `ABI not found for token ${donateToken.contract_address}.`)
					else if (!donateRelayer) logger.fatalError(ErrorCodes.relayer_not_found, `Relayer not found for token ${donateToken.contract_address}.`)
					else {

						/** Transaction params */
						const to = ownerWallet.address
						const amount = floatToBigint(amountEntry, BigInt(donateToken.decimals))
						logger.debug({ from: wallet.address, to, amount })

						/** Function signature */
						let functionSignature: string | undefined
						const abiInterface = new ethers.Interface(donateAbi.abi)
						const transferFragment = abiInterface.getFunction('transfer')
						if (!transferFragment) logger.error(ErrorCodes.blockchain_failed, `Transfer function not found in ABI: ${donateAbi.id}`)
						else {
							functionSignature = abiInterface.encodeFunctionData(transferFragment, [to, amount])
							logger.debug({ functionSignature })


							/** Token Contract */
							const tokenContract = await initToken({ token: donateToken, rpc: donateRpc, abi: donateAbi, relayer: donateRelayer, logger })
							if (!tokenContract) logger.fatalError(ErrorCodes.blockchain_initiate_failed, `Error initializing token contract ${donateToken.contract_address}.`)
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
									chainId: donateRpc.chain_id,
									verifyingContract: donateToken.contract_address,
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

	return responseData
}