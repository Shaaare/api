import { isAddress } from 'npm:ethers@6.12.1'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.48.1'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { Logger } from '../utils/error/logger.ts'
import { IDonateRequest } from './interfaces/donate-request.interface.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { decodeFunctionSignature } from '../utils/blockchain/functions/decode-function-signature.ts'
import { TransactionInsert, TransactionRecord, UserRecord, WalletRecord } from '../utils/types/common-types.ts'
import { Database } from '../utils/database/types/database.types.ts'
import { getTokenDataFromAddress } from '../utils/blockchain/functions/get-token.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'
import { verifySignature } from '../utils/blockchain/functions/verify-signature.ts'
import { getBlockchainName } from '../utils/blockchain/functions/get-blockchain-name.ts'
import { formatEther } from 'npm:ethers@6.12.1'


const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const BLOCKCHAIN_CONTRACT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_CONTRACT_CHAIN_ID') || '0')
const DONATE_MAX_PER_DAY = parseInt(Deno.env.get('DONATE_MAX_PER_DAY') || '30')

interface ProcessDonateParams extends IDonateRequest {
  user: UserRecord
  supabase: SupabaseClient<Database>
  logger: Logger
}

export const processDonate = async ({
	functionSignature,
	sig,
	nonce: nonceEntry,
	postId,
	user,
	supabase,
	logger,
}: ProcessDonateParams): Promise<TransactionRecord | null> => {
	let transaction: TransactionRecord | null = null
	let userWallet: WalletRecord | null = null

	/** Requirement security check */
	if (!BLOCKCHAIN_CONTRACT_ADDRESS || !isAddress(BLOCKCHAIN_CONTRACT_ADDRESS)) logger.error(ErrorCodes.blockchain_invalid_address, 'Invalid contract address.')
	else if (!BLOCKCHAIN_CONTRACT_CHAIN_ID || BLOCKCHAIN_CONTRACT_CHAIN_ID === 0) logger.error(ErrorCodes.blockchain_invalid_chain_id, 'Invalid chain id.')

	/** Request data */
	else if (!postId)  logger.error(ErrorCodes.bad_request, 'Missing post id.')
	else if (!functionSignature)  logger.error(ErrorCodes.bad_request, 'Missing function signature.')
	else if (!sig)  logger.error(ErrorCodes.bad_request, 'Missing signature.')
	else if (!nonceEntry)  logger.error(ErrorCodes.bad_request, 'Missing nonce.')
	else {

		/** Parse nonce */
		let nonce: bigint
		if (typeof nonceEntry === 'string') nonce = BigInt(nonceEntry.replace(/\D/g, ''))
		else nonce = BigInt(nonceEntry)

		/** Decode function signature */
		let from: string | undefined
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
		if (!to) logger.error(ErrorCodes.bad_request, 'Missing TO: address.')
		else if (!isAddress(to)) logger.error(ErrorCodes.bad_request, 'Invalid TO: address.')
		else if (!amount) logger.error(ErrorCodes.bad_request, 'Missing amount.')
		else if (amount <= 0) logger.error(ErrorCodes.bad_request, 'Invalid amount.')
		else if (to) {
			/** Check if wallet from to address exist in database */
			const walletResposne = await supabaseService.from('wallet').select().eq('address', to).single()
			if (walletResposne && walletResposne.error) logger.error(ErrorCodes.internal_server_error, walletResposne.error)
			else if (!walletResposne || !walletResposne.data) {
				logger.error(ErrorCodes.unauthorized, `Recipient's wallet address ${to} not found in database.`)
			} else{
				userWallet = walletResposne.data
			}
		}
		if (userWallet && amount && to){
			logger.debug({ to })
			logger.debug({ amount })

			/** Check max donate per day */
			const now = new Date()
			const twentyFourHours = 24 * 60 * 60 * 1000
			const twentyFourHoursAgo = new Date(now.getTime() - twentyFourHours)
			const donationDbResponse = await supabase
				.from('transaction')
				.select('amount')
				.eq('user_id', user.id)
				.eq('type', 'donation')
				.gte('created_at', twentyFourHoursAgo.toISOString())
			if (donationDbResponse && donationDbResponse.error) logger.error(ErrorCodes.internal_server_error, donationDbResponse.error)
			else if (donationDbResponse && donationDbResponse.data && donationDbResponse.data.length >= DONATE_MAX_PER_DAY) {
				logger.error(
					ErrorCodes.donate_max_per_day_exceeded,
					`User ${user.id} cannot donate more than ${DONATE_MAX_PER_DAY} times per day.`,
				)
			}
			else {

				/** Post */
				logger.debug({ postId })
				const postDbResponse = await supabaseService
					.from('post')
					.select('*')
					.eq('id', postId)
					.single()
				logger.debug({ postDbResponse })
				if (postDbResponse && postDbResponse.error) logger.error(ErrorCodes.post_not_found, postDbResponse.error)
				else if (!postDbResponse || !postDbResponse.data) logger.error(ErrorCodes.post_not_found)
				else if (postDbResponse.data.user_id === user.id) logger.error(ErrorCodes.unauthorized, `User ${user.id} cannot donate to his own post.`)
				else {
					const post = postDbResponse.data

					/** User wallet */
					const walletDbResponse = await supabase
						.from('wallet')
						.select()
						.eq('user_id', user.id)
					if (walletDbResponse && walletDbResponse.error) logger.error(ErrorCodes.wallet_not_found, walletDbResponse.error)
					else if (!walletDbResponse || !walletDbResponse.data || walletDbResponse.data.length === 0) logger.error(ErrorCodes.wallet_not_found)
					else if (walletDbResponse.data && walletDbResponse.data.length > 0) {
						const wallet = walletDbResponse.data[0]
						from = wallet.address
						logger.debug({ from: wallet.address })
					}
					if (!from || !isAddress(from)) logger.error(ErrorCodes.wallet_not_found, `User ${user.id} has no wallet.`)
					else {

						/** Token Contract */
						const { token, rpc, abi, relayer } = await getTokenDataFromAddress({
							address: BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase(),
							chainId: BLOCKCHAIN_CONTRACT_CHAIN_ID,
							supabase: supabaseService,
							logger })
						const tokenContract = await initToken({ token, rpc, abi, relayer, logger })
						if (!tokenContract) logger.error(ErrorCodes.blockchain_initiate_failed, `Error initializing token contract ${token?.contract_address}.`)
						else {
							const name = await tokenContract.name()
							const chainId = await tokenContract.chainId()

							/** Check nonce */
							const currentNonce = await tokenContract.getNonce(from)
							if (nonce < currentNonce) logger.error(ErrorCodes.blockchain_invalid_nonce)
							else {
								logger.debug({ nonce, currentNonce })

								/** Verify signature */
								const signerAddress = verifySignature({
									contractAddress: BLOCKCHAIN_CONTRACT_ADDRESS,
									tokenName: name,
									chainId,
									functionSignature,
									from: from.toLowerCase(),
									nonce,
									signature: sig,
								})
								logger.debug({ signerAddress })
								if (!signerAddress || !isAddress(signerAddress)) {
									logger.error(ErrorCodes.blockchain_invalid_signature, `Signer address ${signerAddress} is not a valid signer address.`)
								}
								else if (signerAddress.toLowerCase() !== from.toLowerCase()) {
									logger.error(
										ErrorCodes.unauthorized,
										`This transaction is corrupted or user ${user.id} is not the owner.`,
									)
								}
								else {

									/** Decompose signature */
									const r = `${sig.substring(0, 66)}`
									const s = `0x${sig.substring(66, 130)}`
									const v = BigInt(parseInt(sig.substring(130, 132), 16))
									logger.debug({ r, s, v })

									/** Send Meta-transaction */
									const sent_at = new Date().toISOString()
									const tx = await tokenContract.executeMetaTransaction(signerAddress, functionSignature, r, s, v)
									if (!tx) logger.error(ErrorCodes.blockchain_tx_failed, `Failed to send donation from ${from} to ${to}.`)
									else {
										logger.info(`Transaction ${tx.hash.toLowerCase()} sent donation from ${from} to ${to}.`)

										/** Save transaction to database */
										const chain_id = parseInt((await tokenContract.chainId()).toString())
										const network_name = getBlockchainName(chain_id)
										const token_symbol = await tokenContract.symbol()

										const newTransaction: TransactionInsert = {
											user_id: user.id,
											post_id: post.id,
											network_name,
											type: 'donation',
											chain_id,
											hash: tx.hash.toLowerCase(),
											status: 'pending',
											contract_address: tokenContract.address,
											token_symbol,
											from,
											to,
											amount: parseFloat(formatEther(amount)),
											created_at: sent_at,
											updated_at: sent_at,
											sent_at,
										}

										const { data: txData, error: txError } = await supabaseService
											.from('transaction')
											.insert(newTransaction)
											.select()
										if (txError) logger.error(ErrorCodes.internal_server_error, txError)
										else if (!txData || txData.length === 0) logger.error(ErrorCodes.internal_server_error, `Cannot insert transaction ${tx.hash.toLowerCase()}.`)
										else transaction = txData[0]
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