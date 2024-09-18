import { isAddress } from 'npm:ethers@6.12.1'
import { User } from 'npm:@supabase/supabase-js@2.43.1'
import { Logger } from '../utils/error/logger.ts'
import { createUserClient, getAuthUser, supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'
import { getTokenData } from '../utils/blockchain/functions/get-token.ts'

type GetNonceRequest = {
	tokenId?: number
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `get-nonce` EF')

	try {
		/** Params */
		const { tokenId } = await req.json() as GetNonceRequest
		if (!tokenId) return logger.fatalError(ErrorCodes.bad_request, `'tokenId' is required.`)
		if (tokenId <= 0) return logger.fatalError(ErrorCodes.bad_request, `'tokenId' is invalid.`)

		/** Authenticate user */
		let authUser: User
		const supabase = createUserClient(req)
		if (!supabase) return logger.fatalError(ErrorCodes.unauthorized, 'Cannot initialize Supabase client.')
		try {
			authUser = await getAuthUser(supabase, req)
		} catch (e) {
			return logger.fatalError(ErrorCodes.unauthorized, e)
		}

		/** User data */
		const { data: userData, error: userError } = await supabase
			.from('user')
			.select()
			.eq('auth_id', authUser.id)
		if (userError) return logger.fatalError(ErrorCodes.user_not_found, userError)
		if (!userData || userData.length === 0) return logger.fatalError(ErrorCodes.user_not_found)
		const user = userData[0]
		logger.debug({ user: { id: user.id } })

		/** Token data */
		const { token, rpc, abi, relayer } = await getTokenData({ id: tokenId, supabase: supabaseService, logger })
		if (!token) return logger.fatalError(ErrorCodes.token_not_found)
		if (!token.is_enabled) return logger.fatalError(ErrorCodes.token_disabled)
		if (!rpc) return logger.fatalError(ErrorCodes.rpc_not_found, `Token ${tokenId} hasn't valid RPC.`)
		if (!rpc.is_enabled) return logger.fatalError(ErrorCodes.rpc_not_active, `RPC ${rpc.id} is disabled.`)
		if (!abi) return logger.fatalError(ErrorCodes.abi_not_found, `Token ${tokenId} hasn't valid ABI.`)
		if (!relayer) return logger.fatalError(ErrorCodes.relayer_not_found, `Token ${tokenId} hasn't valid relayer.`)

		/** Chain id */
		const contractAddress = token.contract_address
		const chainId = rpc.chain_id

		/** Requirement security check */
		if (!isAddress(contractAddress)) return logger.fatalError(ErrorCodes.blockchain_invalid_address, 'Invalid smart contract address.')
		if (!chainId || chainId === 0) return logger.fatalError(ErrorCodes.blockchain_invalid_chain_id, 'Invalid chain id.')

		/** User wallet */
		const { data: walletData, error: walletError } = await supabase
			.from('wallet')
			.select()
			.eq('user_id', user.id)
		if (walletError) return logger.fatalError(ErrorCodes.wallet_not_found, walletError)
		if (!walletData || walletData.length === 0) return logger.fatalError(ErrorCodes.wallet_not_found)
		const wallet = walletData[0]
		if (!isAddress(wallet.address)) return logger.fatalError(ErrorCodes.wallet_invalid)
		logger.debug({ wallet: wallet.address })

		/** Token Contract */
		const tokenContract = await initToken({ token, rpc, abi, relayer, logger })
		if (!tokenContract) return logger.fatalError(ErrorCodes.internal_server_error, `Error initializing token contract ${contractAddress}.`)

		/** Nonce */
		let nonce: bigint | undefined | null
		nonce = await tokenContract.getNonce(wallet.address)
		if (nonce === undefined || nonce === null) return logger.fatalError(ErrorCodes.internal_server_error, 'Cannot get nonce.')
		logger.debug(`Blockchain nonce: ${nonce}`)

		/** Increment nonce with pending transaction length */
		const pendingTxDbResponse = await supabase
			.from('transaction')
			.select('*')
			.eq('user_id', user.id)
			.eq('status', 'pending')
			.eq('contract_address', contractAddress.toLowerCase())
			.eq('chain_id', chainId)
		if (pendingTxDbResponse && pendingTxDbResponse.data && pendingTxDbResponse.data.length > 0) {
			for (const tx of pendingTxDbResponse.data) {
				const { hash } = tx
				if (hash) {
					const tx = await tokenContract.fallbackProvider.getTransaction(hash)
					if (tx && (!tx.blockHash || tx.blockHash === '')) {
						nonce += BigInt(1)
					}
				}
			}
			logger.debug(`Pending transaction(s): ${pendingTxDbResponse.data.length}`)
			logger.debug(`Nonce incremented: ${nonce}`)
		}

		return new Response(
			JSON.stringify({ nonce: nonce.toString() }),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
