import { isAddress } from 'npm:ethers@6.12.1'
import { User } from 'npm:@supabase/supabase-js@2.43.1'
import { Logger } from '../utils/error/logger.ts'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'

const BLOCKCHAIN_DEFAULT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_DEFAULT_CHAIN_ID') || '0')
const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || null // XKO contract address

type GetNonceRequest = {
	tokenAddress?: string
	chainId?: number
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `get-nonce` EF')

	try {
		/** Contract address */
		let contractAddress: string | null = BLOCKCHAIN_CONTRACT_ADDRESS || null // Default value XKO
		const { tokenAddress, chainId: tokenChainId } = await req.json() as GetNonceRequest
		if (tokenAddress) contractAddress = tokenAddress

		/** Chain id */
		let chainId = BLOCKCHAIN_DEFAULT_CHAIN_ID
		if (tokenChainId || tokenChainId === 0) chainId = tokenChainId

		/** Requirement security check */
		if (!isAddress(contractAddress)) return logger.fatalError(ErrorCodes.blockchain_invalid_address, 'Invalid smart contract address.')
		if (!chainId || chainId === 0) return logger.fatalError(ErrorCodes.blockchain_invalid_chain_id, 'Invalid chain id.')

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
		const { data: userData, error: userError } = await supabase
			.from('user')
			.select()
			.eq('auth_id', authUser.id)
		if (userError) return logger.fatalError(ErrorCodes.user_not_found, userError)
		if (!userData || userData.length === 0) return logger.fatalError(ErrorCodes.user_not_found)
		const user = userData[0]

		/** User wallet */
		const { data: walletData, error: walletError } = await supabase
			.from('wallet')
			.select()
			.eq('user_id', user.id)
		if (walletError) return logger.fatalError(ErrorCodes.wallet_not_found, walletError)
		if (!walletData || walletData.length === 0) return logger.fatalError(ErrorCodes.wallet_not_found)
		const wallet = walletData[0]
		if (!isAddress(wallet.address)) return logger.fatalError(ErrorCodes.wallet_invalid)
		logger.debug({ signer: wallet.address })

		let nonce: bigint | undefined | null
		const token = await initToken({ address: contractAddress, chainId, logger })
		if (!token) return logger.fatalError(ErrorCodes.internal_server_error, `Error initializing token contract ${contractAddress}.`)
		nonce = await token.getNonce(wallet.address)
		if (nonce === undefined || nonce === null) return logger.fatalError(ErrorCodes.internal_server_error, 'Cannot get nonce.')
		logger.debug(`Blockchain nonce: ${nonce}`)

		/** Increment nonce with pending transaction length */
		const pendingTxDbResponse = await supabase
			.from('transaction')
			.select('*')
			.eq('user_id', user.id)
			.eq('status', 'pending')
			.eq('contract_address', contractAddress.toLowerCase())
		if (pendingTxDbResponse && pendingTxDbResponse.data && pendingTxDbResponse.data.length > 0) {
			for (const tx of pendingTxDbResponse.data) {
				const { hash } = tx
				if (hash) {
					const tx = await token.fallbackProvider.getTransaction(hash)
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
