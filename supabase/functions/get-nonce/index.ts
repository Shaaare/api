import { User } from 'npm:@supabase/supabase-js@2.39.7'
import { recoverTypedSignature, SignTypedDataVersion } from 'npm:@metamask/eth-sig-util@7.0.1'
import { Logger } from '../utils/error/logger.ts'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { XKOContract } from '../utils/blockchain/contracts/xko-contract.ts'
import ERC20Artifact from '../utils/blockchain/artifacts/XKOPolygon.sol/XKOPolygon.json' with { type: 'json' }
import { ethers, Wallet, isAddress, TypedDataDomain, TypedDataField } from 'npm:ethers@6.11.1'
import { getBlockchainName } from '../utils/blockchain/functions/get-blockchain-name.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { formatEther } from 'npm:ethers@6.11.1'
import { xkoRelayer } from '../utils/blockchain/relayers/xko-relayer.ts'

const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `get-nonce` EF')

	/** Requirement security check */
	if (!BLOCKCHAIN_CONTRACT_ADDRESS || !isAddress(BLOCKCHAIN_CONTRACT_ADDRESS))
		return logger.fatalError(ErrorCodes.internal_server_error, 'Invalid smart contract address.')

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

	/** User wallet */
	const walletDbResponse = await supabase
		.from('wallet')
		.select()
		.eq('user_id', user.id)
	if (walletDbResponse && walletDbResponse.error) return logger.fatalError(ErrorCodes.wallet_not_found, walletDbResponse.error)
	if (!walletDbResponse || !walletDbResponse.data || walletDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.wallet_not_found)
	const wallet = walletDbResponse.data[0]
	if (!isAddress(wallet.address)) return logger.fatalError(ErrorCodes.wallet_invalid)
	logger.debug({ signer: wallet.address })

	let nonce: bigint
	const xko = new XKOContract(logger)
	nonce = await xko.getNonce(wallet.address)
	if (!nonce) return logger.fatalError(ErrorCodes.internal_server_error, 'Cannot get nonce.')
	logger.debug(`Blockchain nonce: ${nonce}`)

	/** Increment nonce with pending transaction length */
	const pendingTxDbResponse = await supabase
		.from('transaction')
		.select('id')
		.eq('user_id', user.id)
		.eq('status', 'pending')
		.eq('contract_address', BLOCKCHAIN_CONTRACT_ADDRESS)
	if (pendingTxDbResponse && pendingTxDbResponse.data && pendingTxDbResponse.data.length > 0) {
		nonce += BigInt(pendingTxDbResponse.data.length)
		logger.debug(`Pending transaction(s): ${pendingTxDbResponse.data.length}`)
		logger.debug(`Nonce incremented: ${nonce}`)
	}

	return new Response(
		JSON.stringify({ nonce: nonce.toString() }),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})
