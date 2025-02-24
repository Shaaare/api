import { isAddress } from 'npm:ethers@6.12.1'
import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { TxType, UserRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { IRewardRequest } from './interfaces/reward-request.inteface.ts'
import { IPrepareRewardResponse } from './interfaces/prepare-reward-response.interface.ts'
import { verifyUserRewardable } from './utils/verify-user-rewardable.ts'
import { getTokenDataFromAddress } from '../utils/blockchain/functions/get-token.ts'

const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
const BLOCKCHAIN_CONTRACT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_CONTRACT_CHAIN_ID') || '0')

export async function prepareProfilePicReward({ type, table, record, old_record }: IRewardRequest, logger: Logger): Promise<IPrepareRewardResponse> {
	const rewardType: TxType = 'reward_profile_pic'

	const NEW_USER = record as UserRecord
	const OLD_USER = old_record as UserRecord

	const { id, profile_pic, profile_pic_score } = NEW_USER

	if (table !== 'user') throw new Error(`Profile picture reward: ${table} is not a valid table.`)
	if (type !== 'UPDATE') throw new Error('Profile picture reward only on row update.')
	if (profile_pic === null) throw new Error(`Profile picture not set for user ${id}.`)
	if (OLD_USER.has_user_approval === NEW_USER.has_user_approval) throw new Error(`'has_user_approval' not changed for user ${id}.`)
	if (!verifyUserRewardable(NEW_USER, logger)) throw new Error(`Profile picture not rewardable for user ${id}.`)

	const userWallet = await getUserWallet(id, supabaseService, logger)
	if (!userWallet || !userWallet.address) throw new Error(`User ${id} wallet not found.`)
	if (!isAddress(userWallet.address)) throw new Error(`User ${id} wallet address not valid.`)

	/** Check IF profile pic already rewarded  */
	const transactions = await supabaseService
		.from('transaction')
		.select('id, hash')
		.eq('user_id', id)
		.eq('type', 'reward_profile_pic')
		.in('status', ['success', 'pending'])
	if (transactions.data && transactions.data.length > 0) {
		const hashList: string[] = []
		transactions.data.forEach(transaction => {
			if (transaction.hash) hashList.push(transaction.hash)
		})
		throw new Error(`User ${id} is already rewarded with transaction(s): ${hashList.toString()}`)
	}

	const { token, rpc, abi, relayer }= await getTokenDataFromAddress({
		address: BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase(),
		chainId: BLOCKCHAIN_CONTRACT_CHAIN_ID,
		supabase: supabaseService,
		logger,
	})

	return {
		rewardType,
		user_id: id,
		prompt: null,
		token,
		rpc,
		abi,
		relayer,
		amount: profile_pic_score,
		to: userWallet.address,
	}
}