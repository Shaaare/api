import { isAddress } from 'npm:ethers@6.12.1'
import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { PostRecord, RelayerRecord, RpcRecord, SmartContractAbiRecord, TokenRecord, TxType } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { UserRecord } from '../utils/types/common-types.ts'
import { IRewardRequest } from './interfaces/reward-request.inteface.ts'
import { IPrepareRewardResponse } from './interfaces/prepare-reward-response.interface.ts'
import { getTokenData } from '../utils/blockchain/functions/get-token.ts'
import { verifyPostRewardable } from './utils/verify-post-rewardable.ts'

const PAYMENT_TOKEN_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const PAYMENT_TOKEN_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_CONTRACT_CHAIN_ID') || '0')

export async function preparePostReward({ type, table, record, old_record }: IRewardRequest, logger: Logger): Promise<IPrepareRewardResponse> {
	const rewardType: TxType = 'reward_post'

	const NEW_POST = record as PostRecord
	const OLD_POST = old_record as PostRecord

	if (!PAYMENT_TOKEN_ADDRESS) throw new Error(`Payment token address not found.`)
	if (!PAYMENT_TOKEN_CHAIN_ID) throw new Error(`Payment token chain id not found.`)
	if (!NEW_POST) throw new Error(`Post record not found.`)
	if (!OLD_POST) throw new Error(`Old post record not found.`)
	if (!NEW_POST.prompt_id) throw new Error(`Post ${NEW_POST.id} haven't prompt.`)

	const { id, user_id, score } = NEW_POST
	let token: TokenRecord | null = null
	let rpc: RpcRecord | null = null
	let abi: SmartContractAbiRecord | null = null
	let relayer: RelayerRecord | null = null

	if (table !== 'post') throw new Error(`Post reward: ${table} is not a valid table.`)
	if (type !== 'UPDATE') throw new Error(`Post ${id} reward only on row update.`)
	if (OLD_POST.has_user_approval === NEW_POST.has_user_approval) throw new Error(`Post ${id} approval status not changed.`)
	if (!verifyPostRewardable(NEW_POST, logger)) throw new Error(`Post ${id} not rewardable.`)

	/** Get user wallet */
	let user: UserRecord | null = null
	const userResponse = await supabaseService
		.from('user')
		.select('*')
		.eq('id', user_id)
	if (userResponse && userResponse.data && userResponse.data.length > 0) user = userResponse.data[0]
	if (!user) throw new Error(`User ${user_id} not found.`)

	const userWallet = await getUserWallet(user_id, supabaseService, logger)
	if (!userWallet || !userWallet.address) throw new Error(`User ${id} wallet not found.`)
	if (!isAddress(userWallet.address)) throw new Error(`User ${id} wallet address not valid.`)

	/** Check prompt and payment */
	let isValidPrompt = true
	let price = 0
	let paiementValue = 0

	const promptResponse = await supabaseService
		.from('prompt')
		.select('*')
		.eq('id', NEW_POST.prompt_id)
		.single()
	if (promptResponse.error) throw new Error(promptResponse.error.message)
	if (!promptResponse.data) throw new Error(`Prompt ${NEW_POST.prompt_id} not found.`)
	const prompt = promptResponse.data || null
	const tokenId = prompt ? prompt.reward_token_id : null
	price = prompt && prompt.price ? prompt.price : 0

	/** Get token data */
	if (!tokenId) throw new Error(`Prompt ${prompt.id} haven't token.`)
	try {
		const tokenData = await getTokenData({ id: tokenId, supabase: supabaseService, logger })
		if (tokenData){
			if (tokenData.token) token = tokenData.token
			if (tokenData.rpc) rpc = tokenData.rpc
			if (tokenData.abi) abi = tokenData.abi
			if (tokenData.relayer) relayer = tokenData.relayer
		}
	} catch (e) {
		throw new Error(`Error getting token data: ${e.message}`)
	}

	if (!token) throw new Error(`Token ${tokenId} not found.`)
	if (!rpc) throw new Error(`RPC from token ${tokenId} not found.`)
	if (!abi) throw new Error(`ABI from token ${tokenId} not found.`)
	if (!relayer) throw new Error(`Relayer from token ${tokenId} not found.`)

	if (price && price > 0) {
		/** Get prompt paiment transactions */
		const { data: txResponse, error: txError } = await supabaseService
			.from('transaction')
			.select('*')
			.eq('prompt_id', NEW_POST.prompt_id)
			.eq('type', 'payment_prompt')
			.in('status', ['success'])
		if (txError) throw new Error(txError.message)
		else if (!txResponse || txResponse.length === 0) isValidPrompt = false
		else if (isValidPrompt && txResponse && txResponse.length > 0) {
			/** Increment paiementValue if check token from tx */
			if (token && rpc) {
				for (const tx of txResponse) {
					if (
						tx.contract_address.toLowerCase() === PAYMENT_TOKEN_ADDRESS.toLowerCase()  &&
						tx.chain_id === PAYMENT_TOKEN_CHAIN_ID
					) {
						paiementValue += tx.amount
					}
				}

				/** Check paiementValue */
				if (price > 0 && paiementValue < price) {
					isValidPrompt = false
				}
			}

		}
	}
	if (!isValidPrompt) throw new Error(`Post ${id} prompt not valid. Price: ${price} XKO, Paiement: ${paiementValue} XKO.`)

	/** Check IF already rewarded */
	const transactionResponse = await supabaseService
		.from('transaction')
		.select('id, hash')
		.eq('post_id', id)
		.eq('type', 'reward_post')
		.in('status', ['success', 'pending'])
	if(transactionResponse.data && transactionResponse.data.length > 0) {
		const hashList: string[] = []
		for (const transaction of transactionResponse.data) {
			if(transaction.hash) hashList.push(transaction.hash)
		}
		throw new Error(`Post ${id} is already rewarded with transaction(s): ${hashList.toString()}`)
	}

	/** Check IF the user has less than "user.retries_posts" on last 24h with success or pending transactions */
	const now = new Date()
	const _24HoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
	const postsToday = await supabaseService
		.from('post')
		.select('id, transaction!inner(hash)')
		.eq('user_id', user_id)
		.eq('transaction.user_id', user_id)
		.eq('transaction.type', 'reward_post')
		.in('transaction.status', ['success', 'pending'])
		.gte('created_at', _24HoursAgo.toISOString())
	if (postsToday.error) throw new Error(postsToday.error.message)
	if (postsToday.data?.length >= user.max_posts_per_day) throw new Error(`User ${user_id} has already ${user.retries_posts} rewards today.`)

	return {
		rewardType,
		post_id: id,
		user_id,
		prompt,
		token,
		rpc,
		abi,
		relayer,
		amount: score,
		to: userWallet?.address,
	}
}
