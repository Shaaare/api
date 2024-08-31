import { User } from 'npm:@supabase/supabase-js@2.43.1'
import { corsHeaders } from '../_shared/cors.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createUserClient, getAuthUser, supabaseService } from '../utils/database/supabase-client.ts'
import { decodeFunctionSignature } from '../utils/blockchain/functions/decode-function-signature.ts'
import { isAddress } from 'npm:ethers@6.12.1'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'
import { verifySignature } from '../utils/blockchain/functions/verify-signature.ts'
import { bigintToFloat } from '../utils/blockchain/functions/convertors.ts'

// Setup type definitions for built-in Supabase Runtime APIs
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'

export interface IPaymentRequest {
	/** Function binary code */
	functionSignature: string
	/** Signature */
	sig: string
	/** User wallet address */
	from: string
	/** User wallet nonce used to generate transaction */
	nonce: string | number | bigint
	/** Post id that needs to be paid */
	postId: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `payment` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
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
		const { data: userData, error: userError } = await supabaseService
			.from('user')
			.select('*')
			.eq('auth_id', authUser.id)
		if (userError) return logger.fatalError(ErrorCodes.internal_server_error, userError)
		if (!userData || userData.length === 0) return logger.fatalError(ErrorCodes.user_not_found, 'User not found.')
		const user = userData[0]

		/** Params check */
		const { postId, from, functionSignature, nonce: nonceEntry, sig } = await req.json() as IPaymentRequest
		if (!postId) return logger.fatalWarn(ErrorCodes.bad_request, 'postId is required.')
		if (!from) return logger.fatalWarn(ErrorCodes.bad_request, 'from is required.')
		if (!functionSignature) return logger.fatalWarn(ErrorCodes.bad_request, 'functionSignature is required.')
		if (!nonceEntry) return logger.fatalWarn(ErrorCodes.bad_request, 'nonce is required.')
		if (!sig) return logger.fatalWarn(ErrorCodes.bad_request, 'sig is required.')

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
			return logger.fatalError(ErrorCodes.bad_request, 'Invalid function signature.')
		}
		logger.debug({ nonce, to, amount })
		if (!to) return logger.fatalError(ErrorCodes.bad_request, 'Missing TO: address.')
		if (!isAddress(to)) return logger.fatalError(ErrorCodes.bad_request, 'Invalid TO: address.')
		if (!amount) return logger.fatalError(ErrorCodes.bad_request, 'Missing amount.')
		if (to) {
			/** Check if to address is relayer */
			const relayerResposne = await supabaseService
				.from('relayer')
				.select('*')
				.eq('address', to.toLowerCase())
			if (relayerResposne && relayerResposne.error) return logger.fatalError(ErrorCodes.internal_server_error, relayerResposne.error)
			if (!relayerResposne || !relayerResposne.data || relayerResposne.data.length === 0)
				return logger.fatalError(ErrorCodes.unauthorized, `${to} isn't relayer.`)
		}

		/** Post data */
		const { data: postResponse, error: postError } = await supabaseService
			.from('post')
			.select('*')
			.eq('id', postId)
		if (postError) return logger.fatalError(ErrorCodes.internal_server_error, postError)
		if (!postResponse || postResponse.length === 0) return logger.fatalWarn(ErrorCodes.post_not_found, `Post ${postId} not found.`)
		const post = postResponse[0]

		/** Prompt data */
		if (!post.prompt) return logger.fatalWarn(ErrorCodes.prompt_not_found, `Prompt not found for post ${postId}.`)
		const { data: promptResponse, error: promptError } = await supabaseService.from('prompt').select().eq('id', post.prompt)
		if (promptError) return logger.fatalError(ErrorCodes.db_select_failed, promptError)
		if (!promptResponse || promptResponse.length === 0) return logger.fatalWarn(ErrorCodes.prompt_not_found, `Prompt ${post.prompt} not found.`)
		const prompt = promptResponse[0]
		if (!prompt.is_enabled) return logger.fatalWarn(ErrorCodes.prompt_rejected, `Prompt ${post.prompt} is disabled.`)

		/** Token data */
		if (!prompt.reward_token) return logger.fatalWarn(ErrorCodes.token_not_found, `Prompt ${post.prompt} has no reward token.`)
		const { data: tokenResponse, error: tokenError } = await supabaseService.from('token').select().eq('id', prompt.reward_token)
		if (tokenError) return logger.fatalError(ErrorCodes.db_select_failed, tokenError)
		if (!tokenResponse || tokenResponse.length === 0) return logger.fatalWarn(ErrorCodes.token_not_found, `Token ${prompt.reward_token} not found.`)
		const token = tokenResponse[0]
		if (!token.is_enabled) return logger.fatalWarn(ErrorCodes.token_rejected, `Token ${prompt.reward_token} is disabled.`)

		/** Rpc data */
		if (!token.rpc) return logger.fatalWarn(ErrorCodes.rpc_failed, `Token ${prompt.reward_token} has no RPC.`)
		const { data: rpcResponse, error: rpcError } = await supabaseService.from('rpc').select().eq('id', token.rpc)
		if (rpcError) return logger.fatalError(ErrorCodes.db_select_failed, rpcError)
		if (!rpcResponse || rpcResponse.length === 0) return logger.fatalWarn(ErrorCodes.rpc_failed, `Token ${prompt.reward_token} has no RPC.`)
		const rpc = rpcResponse[0]

		/** User wallet data */
		const { data: walletResponse, error: walletError } = await supabaseService
			.from('wallet')
			.select('*')
			.eq('address', from)
			.eq('user_id', user.id)
		if (walletError) return logger.fatalError(ErrorCodes.db_select_failed, walletError)
		if (!walletResponse || walletResponse.length === 0) return logger.fatalWarn(ErrorCodes.wallet_not_found, `Wallet ${from} not found.`)
		const wallet = walletResponse.find((w) => w.address.toLowerCase() === from.toLowerCase())
		if (!wallet) return logger.fatalWarn(ErrorCodes.wallet_not_found, `Wallet ${from} not found.`)

		/** Token Contract */
		const tokenContract = await initToken({ address: token.contract_address, chainId: rpc.chain_id, logger })
		if (!tokenContract) return logger.fatalError(ErrorCodes.blockchain_initiate_failed, `Error initializing token contract ${token.contract_address}.`)
		const name = await tokenContract.name()
		const symbol = await tokenContract.symbol()
		const chainId = await tokenContract.chainId()

		/** Check nonce */
		const currentNonce = await tokenContract.getNonce(wallet.address)
		if (nonce < currentNonce) return logger.fatalError(ErrorCodes.blockchain_invalid_nonce)
		logger.debug({ nonce, currentNonce })

		/** Verify signature */
		const signerAddress = verifySignature({
			contractAddress: token.contract_address,
			tokenName: name,
			chainId,
			functionSignature,
			from,
			nonce,
			signature: sig,
		})
		logger.debug({ signerAddress })
		if (!signerAddress || !isAddress(signerAddress))
			return logger.fatalError(ErrorCodes.blockchain_invalid_signature, `${signerAddress} is not a valid signer address.`)
		if (signerAddress.toLowerCase() !== wallet.address.toLowerCase())
			return logger.fatalError(
				ErrorCodes.unauthorized,
				`Payment transaction is corrupted or user ${user.id} is not the owner.`,
			)

		/** Decompose signature */
		const r = `${sig.substring(0, 66)}`
		const s = `0x${sig.substring(66, 130)}`
		const v = BigInt(parseInt(sig.substring(130, 132), 16))
		logger.debug({ r, s, v })

		/** Execute Meta-transaction */
		const sent_at = new Date().toISOString()
		const tx = await tokenContract.executeMetaTransaction(signerAddress, functionSignature, r, s, v)
		if (!tx) {
			return logger.fatalError(ErrorCodes.blockchain_tx_failed, `Failed to send donation from ${from} to ${to}.`)
		}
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
		if (insertResponse && insertResponse.error) return logger.fatalError(ErrorCodes.internal_server_error, insertResponse.error)
		if (!insertResponse || !insertResponse.data || insertResponse.data.length === 0) return logger.fatalError(ErrorCodes.internal_server_error, `Cannot insert transaction ${tx.hash.toLowerCase()}.`)
		const transaction = insertResponse.data[0]
		logger.success(`Payment transaction ${tx.hash.toLowerCase()} is sent.`)

		return new Response(
			JSON.stringify(transaction),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
