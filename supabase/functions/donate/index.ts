import { ethers, formatEther, isAddress, verifyTypedData } from 'npm:ethers@6.12.1'
import { User } from 'npm:@supabase/supabase-js@2.43.1'
import { Logger } from '../utils/error/logger.ts'
import { createUserClient, getAuthUser } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import ERC20Artifact from '../utils/blockchain/artifacts/XKOPolygon.sol/XKOPolygon.json' with { type: 'json' }
import { getBlockchainName } from '../utils/blockchain/functions/get-blockchain-name.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { Token } from '../utils/blockchain/contracts/token.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'

const BLOCKCHAIN_DEFAULT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_DEFAULT_CHAIN_ID') || '0')
const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const DONATE_MAX_PER_DAY = parseInt(Deno.env.get('DONATE_MAX_PER_DAY') || '30')

export interface IDonationRequest {
	functionSignature: string
	sig: string
	nonce: string | number | bigint
	postId: string
}

const decodeFunctionSignature = (functionSignature: string): { to: string | undefined; amount: bigint | undefined } => {
	let to: string | undefined
	let amount: bigint | undefined

	const abiInterface = new ethers.Interface(ERC20Artifact.abi)
	const data = abiInterface.parseTransaction({ data: functionSignature })
	if (!data || data.name !== 'transfer') throw new Error('Invalid function signature.')

	if (data && data.args && data.args.length > 0) {
		for (let index = 0; index < data.args.length; index++) {
			const arg = data.args[index]
			if (index === 0 && arg) to = arg
			if (index === 1 && arg) amount = BigInt(arg)
		}
	}

	return { to, amount }
}

const verifySignature = ({
	contractAddress,
	tokenName,
	chainId,
	functionSignature,
	from,
	nonce,
	signature,
}: { contractAddress: string, tokenName: string; chainId: bigint, functionSignature: string, from: string, nonce: bigint, signature: string }) => {

	const domain: ethers.TypedDataDomain = {
		name: tokenName,
		version: Token.EIP712_VERSION,
		chainId,
		verifyingContract: contractAddress,
	}

	const MetaTransactionType = [
		{ name: 'nonce', type: 'uint256' },
		{ name: 'from', type: 'address' },
		{ name: 'functionSignature', type: 'bytes' },
	]

	const types: Record<string, ethers.TypedDataField[]> = {
		MetaTransaction: MetaTransactionType,
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const message: Record<string, any> = {
		nonce: nonce.toString(),
		from,
		functionSignature,
	}

	return verifyTypedData(domain, types, message, signature)
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `donate` EF')

	try {
		/** Requirement security check */
		if (!BLOCKCHAIN_CONTRACT_ADDRESS || !isAddress(BLOCKCHAIN_CONTRACT_ADDRESS)) return logger.fatalError(ErrorCodes.blockchain_invalid_address, 'Invalid contract address.')
		if (!BLOCKCHAIN_DEFAULT_CHAIN_ID || BLOCKCHAIN_DEFAULT_CHAIN_ID === 0) return logger.fatalError(ErrorCodes.blockchain_invalid_chain_id, 'Invalid chain id.')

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
		if (!walletDbResponse || !walletDbResponse.data || walletDbResponse.data.length === 0) return logger.fatalError(ErrorCodes.wallet_not_found)
		const wallet = walletDbResponse.data[0]
		if (!isAddress(wallet.address)) return logger.fatalError(ErrorCodes.wallet_invalid)
		logger.debug({ signer: wallet.address })

		/** XKO Contract */
		const token = await initToken({ address: BLOCKCHAIN_CONTRACT_ADDRESS, chainId: BLOCKCHAIN_DEFAULT_CHAIN_ID, logger }) // TODO: Update with SHA-954 - Dynamic prompt
		if (!token) return logger.fatalError(ErrorCodes.blockchain_initiate_failed, `Error initializing token contract ${BLOCKCHAIN_CONTRACT_ADDRESS}.`)
		const name = await token.name()
		const chainId = await token.chainId()

		/** Check nonce */
		const currentNonce = await token.getNonce(wallet.address)
		if (nonce < currentNonce) return logger.fatalError(ErrorCodes.blockchain_invalid_nonce)
		logger.debug({ nonce, currentNonce })

		/** Verify signature */
		const signerAddress = verifySignature({
			contractAddress: BLOCKCHAIN_CONTRACT_ADDRESS,
			tokenName: name,
			chainId,
			functionSignature,
			from: wallet.address,
			nonce,
			signature: sig,
		})
		logger.debug({ signerAddress })
		if (!signerAddress || !isAddress(signerAddress))
			return logger.fatalError(ErrorCodes.blockchain_invalid_signature, `Signer address ${signerAddress} is not a valid signer address.`)
		if (signerAddress.toLowerCase() !== wallet.address.toLowerCase())
			return logger.fatalError(
				ErrorCodes.unauthorized,
				`This transaction is corrupted or user ${user.id} is not the owner.`,
			)

		/** XKO Execute Meta-transaction */
		const sent_at = new Date().toISOString()
		const from: string = wallet.address

		/** Decompose signature */
		const r = `${sig.substring(0, 66)}`
		const s = `0x${sig.substring(66, 130)}`
		const v = BigInt(parseInt(sig.substring(130, 132), 16))
		logger.debug({ r, s, v })

		/** Send Meta-transaction */
		const tx = await token.executeMetaTransaction(signerAddress, functionSignature, r, s, v)
		if (!tx) {
			return logger.fatalError(ErrorCodes.blockchain_tx_failed, `Failed to send donation from ${from} to ${to}.`)
		}
		logger.info(`Transaction ${tx.hash.toLowerCase()} sent donation from ${from} to ${to}.`)

		/** Save transaction to database */
		const chain_id = parseInt((await token.chainId()).toString())
		const network_name = getBlockchainName(chain_id)
		const token_symbol = await token.symbol()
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
				contract_address: token.address,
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
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
