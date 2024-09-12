import { isAddress } from 'npm:ethers@6.12.1'
import { decodeFunctionSignature } from '../utils/blockchain/functions/decode-function-signature.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { TransactionRecord, UserRecord } from '../utils/types/common-types.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { getTokenDataFromAddress } from '../utils/blockchain/functions/get-token.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'
import { verifySignature } from '../utils/blockchain/functions/verify-signature.ts'
import { bigintToFloat } from '../utils/blockchain/functions/convertors.ts'

const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const BLOCKCHAIN_CONTRACT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_CONTRACT_CHAIN_ID') || '0')

type ProcessPaymentParams = {
  postId: number;
	from: string;
	functionSignature: string;
	nonce: string | number | bigint;
	sig: string;
	user: UserRecord
	logger: Logger;
}
export const processPayment = async ({ postId, from, functionSignature, nonce: nonceEntry, sig, user, logger }: ProcessPaymentParams) => {
	let transaction: TransactionRecord | null = null

	if (!from) logger.error(ErrorCodes.bad_request, 'from is required.')
	else if (!functionSignature) logger.error(ErrorCodes.bad_request, 'functionSignature is required.')
	else if (!nonceEntry) logger.error(ErrorCodes.bad_request, 'nonce is required.')
	else if (!sig) logger.error(ErrorCodes.bad_request, 'sig is required.')
	else {
		/** Parse nonce */
		let nonce: bigint
		if (typeof nonceEntry === 'string') nonce = BigInt(nonceEntry.replace(/\D/g, ''))
		else nonce = BigInt(nonceEntry)

		/** Decode function signature */
		let to: string | undefined
		let amount: bigint | undefined
		try {
			const args = decodeFunctionSignature(functionSignature)
			if (args && args.to) to = args.to
			if (args && args.amount) amount = args.amount
		} catch (e) {
			logger.error(ErrorCodes.bad_request, e)
			logger.error(ErrorCodes.bad_request, 'Invalid function signature.')
		}
		logger.debug({ nonce, to, amount })
		if (!to) logger.error(ErrorCodes.bad_request, 'Missing TO: address.')
		else if (!isAddress(to)) logger.error(ErrorCodes.bad_request, 'Invalid TO: address.')
		else if (!amount) logger.error(ErrorCodes.bad_request, 'Missing amount.')
		else if (to) {
			/** Check if to address is relayer */
			const relayerResposne = await supabaseService
				.from('relayer')
				.select('*')
				.eq('address', to.toLowerCase())
			if (relayerResposne && relayerResposne.error) logger.error(ErrorCodes.internal_server_error, relayerResposne.error)
			else if (!relayerResposne || !relayerResposne.data || relayerResposne.data.length === 0) logger.error(ErrorCodes.unauthorized, `${to} isn't relayer.`)
			else {
				/** Post data */
				const { data: postResponse, error: postError } = await supabaseService
					.from('post')
					.select('*')
					.eq('id', postId)
				if (postError) logger.error(ErrorCodes.internal_server_error, postError)
				else if (!postResponse || postResponse.length === 0) logger.error(ErrorCodes.post_not_found, `Post ${postId} not found.`)
				else {
					const post = postResponse[0]

					/** Prompt data */
					if (!post.prompt) logger.error(ErrorCodes.prompt_not_found, `Prompt not found for post ${postId}.`)
					else {
						const { data: promptResponse, error: promptError } = await supabaseService.from('prompt').select().eq('id', post.prompt)
						if (promptError) logger.error(ErrorCodes.db_select_failed, promptError)
						else if (!promptResponse || promptResponse.length === 0) logger.error(ErrorCodes.prompt_not_found, `Prompt ${post.prompt} not found.`)
						else {
							const prompt = promptResponse[0]
							if (!prompt.is_enabled) logger.error(ErrorCodes.prompt_rejected, `Prompt ${post.prompt} is disabled.`)
							else {
								/** User wallet */
								const { data: walletResponse, error: walletError } = await supabaseService
									.from('wallet')
									.select('*')
									.eq('address', from)
									.eq('user_id', user.id)
								if (walletError) logger.error(ErrorCodes.db_select_failed, walletError)
								else if (!walletResponse || walletResponse.length === 0) logger.error(ErrorCodes.wallet_not_found, `Wallet ${from} not found.`)
								else {
									const wallet = walletResponse.find((w) => w.address.toLowerCase() === from.toLowerCase())
									if (!wallet) logger.error(ErrorCodes.wallet_not_found, `Wallet ${from} not found.`)
									else {
										/** Token Contract */
										const { token, rpc, abi, relayer } = await getTokenDataFromAddress({
											address: BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase(),
											chainId: BLOCKCHAIN_CONTRACT_CHAIN_ID,
											supabase: supabaseService,
											logger,
										})
										const tokenContract = await initToken({ token, rpc, abi, relayer, logger })
										if (!tokenContract) logger.error(ErrorCodes.blockchain_initiate_failed, `Error initializing token contract ${BLOCKCHAIN_CONTRACT_ADDRESS}.`)
										else {
											const name = await tokenContract.name()
											const symbol = await tokenContract.symbol()
											const chainId = await tokenContract.chainId()

											/** Check nonce */
											const currentNonce = await tokenContract.getNonce(wallet.address)
											if (nonce < currentNonce) logger.error(ErrorCodes.blockchain_invalid_nonce)
											else {
												logger.debug({ nonce, currentNonce })

												/** Verify signature */
												const signerAddress = verifySignature({
													contractAddress: tokenContract.address,
													tokenName: name,
													chainId,
													functionSignature,
													from,
													nonce,
													signature: sig,
												})
												logger.debug({ signerAddress })
												if (!signerAddress || !isAddress(signerAddress)) logger.error(ErrorCodes.blockchain_invalid_signature, `${signerAddress} is not a valid signer address.`)
												else if (signerAddress.toLowerCase() !== wallet.address.toLowerCase()) {
													logger.error(
														ErrorCodes.unauthorized,
														`Payment transaction is corrupted or user ${user.id} is not the owner.`,
													)
												}
												else {
													/** Decompose signature */
													const r = `${sig.substring(0, 66)}`
													const s = `0x${sig.substring(66, 130)}`
													const v = BigInt(parseInt(sig.substring(130, 132), 16))
													logger.debug({ r, s, v })

													/** Execute Meta-transaction */
													const sent_at = new Date().toISOString()
													const tx = await tokenContract.executeMetaTransaction(signerAddress, functionSignature, r, s, v)
													if (!tx) logger.error(ErrorCodes.blockchain_tx_failed, `Failed to send donation from ${from} to ${to}.`)
													else {
														logger.info(`Transaction ${tx.hash.toLowerCase()} sent donation from ${from} to ${to}.`)

														/** Save transaction to database */
														const chain_id = parseInt(chainId.toString())
														const network_name: 'polygon' | 'ethereum' = (chain_id === 80001 || chain_id === 80002 || chain_id === 137) ? 'polygon' : 'ethereum'
														const decimals = await tokenContract.decimals()
														const insertResponse = await supabaseService
															.from('transaction')
															.insert({
																user_id: user.id,
																post_id: post.id,
																network_name,
																type: 'prompt_payment',
																chain_id,
																hash: tx.hash.toLowerCase(),
																status: 'pending',
																contract_address: tokenContract.address,
																token_symbol: symbol,
																from,
																to,
																amount: bigintToFloat(amount, decimals),
																created_at: sent_at,
																updated_at: sent_at,
																sent_at,
															})
															.select()
														if (insertResponse && insertResponse.error) logger.error(ErrorCodes.internal_server_error, insertResponse.error)
														else if (!insertResponse || !insertResponse.data || insertResponse.data.length === 0) logger.error(ErrorCodes.internal_server_error, `Cannot insert transaction ${tx.hash.toLowerCase()}.`)
														else transaction = insertResponse.data[0]
													}
												}
											}
										}
									}
								}
							}
						}
					}
				}
			}
		}
	}
	return transaction
}