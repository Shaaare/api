import { isAddress } from 'npm:ethers@6.11.1'
import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { KycRecord, TxType } from '../utils/types/common-types.ts'
import { IPrepareRewardResponse, IRewardRequest } from './index.ts'
import { Logger } from '../utils/error/logger.ts'

const BLOCKCHAIN_CLAIM_TOKEN_KYC = parseFloat(Deno.env.get('BLOCKCHAIN_CLAIM_TOKEN_KYC') || '0')

export async function prepareKycReward({ type, table, record, old_record }: IRewardRequest, logger: Logger): Promise<IPrepareRewardResponse> {
	const rewardType: TxType = 'reward_kyc'
	const amount: number = BLOCKCHAIN_CLAIM_TOKEN_KYC

	if (amount === 0) throw new Error(`KYC reward is disabled.`)

	const NEW_KYC = record as KycRecord
	const OLD_KYC = old_record as KycRecord

	const { id, user_id, status } = NEW_KYC

	if (table !== 'kyc') throw new Error(`Kyc reward: ${table} is not valid table.`)
	if (type !== 'UPDATE') throw new Error(`Kyc ${id} reward only on row update.`)
	if (OLD_KYC.status === NEW_KYC.status) throw new Error(`Kyc ${id} from user ${user_id}: status not changed.`)
	if (status !== 'verified') throw new Error(`Kyc ${id} from user ${user_id}: not approved.`)

	const userWallet = await getUserWallet(user_id, supabaseService, logger)
	if (!userWallet || !userWallet.address) throw new Error(`User ${id} wallet not found.`)
	if (!isAddress(userWallet.address)) throw new Error(`User ${id} wallet address not valid.`)

	/** Check IF kyc alredy rewarded */
	const transactions = await supabaseService
		.from('transaction')
		.select('id, hash')
		.eq('user_id', user_id)
		.eq('type', 'reward_kyc')
		.in('status', ['success', 'pending'])
	if (transactions.data && transactions.data.length > 0) {
		const hashList: string[] = []
		transactions.data.forEach(transaction => {
			if (transaction.hash) hashList.push(transaction.hash)
		})
		throw new Error(`Kyc from user ${user_id} is already rewarded with transaction(s): ${hashList.toString()}`)
	}

	return {
		rewardType,
		user_id,
		amount,
		to: userWallet?.address,
	}
}