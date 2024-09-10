import { formatEther, isAddress } from 'npm:ethers@6.12.1'
import { User } from 'npm:@supabase/supabase-js@2.43.1'
import { Logger } from '../utils/error/logger.ts'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { getBlockchainName } from '../utils/blockchain/functions/get-blockchain-name.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'
import { corsHeaders } from '../_shared/cors.ts'
import { decodeFunctionSignature } from '../utils/blockchain/functions/decode-function-signature.ts'
import { verifySignature } from '../utils/blockchain/functions/verify-signature.ts'
import { getTokenDataFromAddress } from '../utils/blockchain/functions/get-token.ts'

const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const BLOCKCHAIN_CONTRACT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_CONTRACT_CHAIN_ID') || '0')
const DONATE_MAX_PER_DAY = parseInt(Deno.env.get('DONATE_MAX_PER_DAY') || '30')

export interface IDonationRequest {
	functionSignature: string
	sig: string
	nonce: string | number | bigint
	postId: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `donate` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
		/** Requirement security check */
		if (!BLOCKCHAIN_CONTRACT_ADDRESS || !isAddress(BLOCKCHAIN_CONTRACT_ADDRESS)) return logger.fatalError(ErrorCodes.blockchain_invalid_address, 'Invalid contract address.')
		if (!BLOCKCHAIN_CONTRACT_CHAIN_ID || BLOCKCHAIN_CONTRACT_CHAIN_ID === 0) return logger.fatalError(ErrorCodes.blockchain_invalid_chain_id, 'Invalid chain id.')

		/** Request data */
		const { functionSignature, sig, nonce: nonceEntry, postId } = await req.json() as IDonationRequest
		if (!postId) return logger.fatalError(ErrorCodes.bad_request, 'Missing post id.')
		if (!functionSignature) return logger.fatalError(ErrorCodes.bad_request, 'Missing function signature.')
		if (!sig) return logger.fatalError(ErrorCodes.bad_request, 'Missing signature.')
		if (!nonceEntry) return logger.fatalError(ErrorCodes.bad_request, 'Missing nonce.')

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
			return logger.fatalError(ErrorCodes.bad_request, 'Invalid function signature.')
		}
		if (!to) return logger.fatalError(ErrorCodes.bad_request, 'Missing TO: address.')
		if (!isAddress(to)) return logger.fatalError(ErrorCodes.bad_request, 'Invalid TO: address.')
		if (!amount) return logger.fatalError(ErrorCodes.bad_request, 'Missing amount.')
		if (amount <= 0) return logger.fatalError(ErrorCodes.bad_request, 'Invalid amount.')
		if (to) {
			/** Check if wallet from to address exist in database */
			const walletResposne = await supabaseService.from('wallet').select().eq('address', to)
			if (walletResposne && walletResposne.error) return logger.fatalError(ErrorCodes.internal_server_error, walletResposne.error)
			if (!walletResposne || !walletResposne.data || walletResposne.data.length === 0)
				return logger.fatalError(ErrorCodes.unauthorized, `Recipient's wallet address ${to} not found in database.`)
		}
		logger.debug({ to })
		logger.debug({ amount })

		/** Authenticate user */
		let authUser: User
		const supabase = createUserClient(req)
		if (!supabase) return logger.fatalError(ErrorCodes.unauthorized, 'Cannot initialize Supabase client.')
		try {
			authUser = await getAuthUser(supabase, req)
		} catch (e) {
			return logger.fatalError(ErrorCodes.unauthorized, e)
		}
		logger.debug(`User uuid: ${authUser.id}`)

		/** User data */
		const userDbResponse = await supabase
			.from('user')
			.select()
			.eq('auth_id', authUser.id)
		if (userDbResponse && userDbResponse.error) return logger.fatalError(ErrorCodes.user_not_found, userDbResponse.error)
		if (!userDbResponse || !userDbResponse.data || userDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.user_not_found)
		const user = userDbResponse.data[0]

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
		if (donationDbResponse && donationDbResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, donationDbResponse.error)
		if (donationDbResponse && donationDbResponse.data && donationDbResponse.data.length >= DONATE_MAX_PER_DAY)
			return logger.fatalError(ErrorCodes.donate_max_per_day_exceeded, `User ${user.id} cannot donate more than ${DONATE_MAX_PER_DAY} times per day.`)

		/** Post */
		logger.debug({ postId })
		const postDbResponse = await supabaseService
			.from('post')
			.select('*')
			.eq('id', postId)
		logger.debug({ postDbResponse })
		if (postDbResponse && postDbResponse.error) return logger.fatalError(ErrorCodes.post_not_found, postDbResponse.error)
		if (!postDbResponse || !postDbResponse.data || postDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.post_not_found)
		const post = postDbResponse.data[0]
		if (post.user_id === user.id) return logger.fatalError(ErrorCodes.unauthorized, `User ${user.id} cannot donate to his own post.`)

		/** User wallet */
		const walletDbResponse = await supabase
			.from('wallet')
			.select()
			.eq('user_id', user.id)
		if (walletDbResponse && walletDbResponse.error) return logger.fatalError(ErrorCodes.wallet_not_found, walletDbResponse.error)
		else if (!walletDbResponse || !walletDbResponse.data || walletDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.wallet_not_found)
		else if (walletDbResponse.data && walletDbResponse.data.length > 0) {
			const wallet = walletDbResponse.data[0]
			logger.debug({ signer: wallet.address })
			if (!isAddress(wallet.address)) return logger.fatalError(ErrorCodes.wallet_invalid)
			else from = wallet.address
		}
		if (!from || !isAddress(from)) return logger.fatalError(ErrorCodes.wallet_not_found, `User ${user.id} has no wallet.`)

		/** Token Contract */
		const { token, rpc, abi, relayer } = await getTokenDataFromAddress({
			address: BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase(),
			chainId: BLOCKCHAIN_CONTRACT_CHAIN_ID,
			supabase: supabaseService,
			logger })
		const tokenContract = await initToken({ token, rpc, abi, relayer, logger })
		if (!tokenContract) return logger.fatalError(ErrorCodes.blockchain_initiate_failed, `Error initializing token contract ${token?.contract_address}.`)
		const name = await tokenContract.name()
		const chainId = await tokenContract.chainId()

		/** Check nonce */
		const currentNonce = await tokenContract.getNonce(from)
		if (nonce < currentNonce) return logger.fatalError(ErrorCodes.blockchain_invalid_nonce)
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
			return logger.fatalError(ErrorCodes.blockchain_invalid_signature, `Signer address ${signerAddress} is not a valid signer address.`)
		}
		else if (signerAddress.toLowerCase() !== from.toLowerCase()) {
			return logger.fatalError(
				ErrorCodes.unauthorized,
				`This transaction is corrupted or user ${user.id} is not the owner.`,
			)
		}

		/** Decompose signature */
		const r = `${sig.substring(0, 66)}`
		const s = `0x${sig.substring(66, 130)}`
		const v = BigInt(parseInt(sig.substring(130, 132), 16))
		logger.debug({ r, s, v })

		/** Send Meta-transaction */
		const sent_at = new Date().toISOString()
		const tx = await tokenContract.executeMetaTransaction(signerAddress, functionSignature, r, s, v)
		if (!tx) {
			return logger.fatalError(ErrorCodes.blockchain_tx_failed, `Failed to send donation from ${from} to ${to}.`)
		}
		logger.info(`Transaction ${tx.hash.toLowerCase()} sent donation from ${from} to ${to}.`)

		/** Save transaction to database */
		const chain_id = parseInt((await tokenContract.chainId()).toString())
		const network_name = getBlockchainName(chain_id)
		const token_symbol = await tokenContract.symbol()
		const insertResponse = await supabaseService
			.from('transaction')
			.insert({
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
			})
			.select()
		if (insertResponse && insertResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, insertResponse.error)
		if (!insertResponse || !insertResponse.data || insertResponse.data.length === 0) return logger.fatalError(ErrorCodes.internal_server_error, `Cannot insert transaction ${tx.hash.toLowerCase()}.`)
		logger.success(`Donation transaction ${tx.hash.toLowerCase()} is sent.`)

		return new Response(
			JSON.stringify({
				hash: tx.hash,
				status: 'pending',
			}),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
