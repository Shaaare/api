import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { KycRecord, RewardType } from '../utils/types/common-types.ts'
import { IRewardRequest } from './index.ts'

const BLOCKCHAIN_CLAIM_TOKEN_KYC = parseFloat(Deno.env.get('BLOCKCHAIN_CLAIM_TOKEN_KYC') || '0')

interface IPrepareKycResponse {
	rewardType: RewardType | undefined
	user_id: number
	amount: number | null | undefined
	to: string | undefined
}

export async function prepareKycReward({ type, table, record, old_record }: IRewardRequest): Promise<IPrepareKycResponse> {
	if (table !== 'kyc') throw new Error('Invalid table.')
	
	let rewardType: RewardType | undefined = undefined
	let user_id: number | undefined = undefined
	let amount: number | null | undefined = undefined
	let to: string | undefined = undefined

	const currentKyc = record as KycRecord
	const oldKyc = old_record as KycRecord

	if (type !== 'UPDATE') throw new Error('Invalid type.')
	if (oldKyc.status === currentKyc.status) {
		throw new Error('No kyc status to check.')
	}

	if (currentKyc.status !== 'verified') {
		throw new Error('Kyc not approved.')
	}

	const userWallet = await getUserWallet(currentKyc.user_id, supabaseService)
	
	rewardType = 'reward_kyc'
	user_id = currentKyc.user_id
	to = userWallet?.address
	amount = BLOCKCHAIN_CLAIM_TOKEN_KYC

	return {
		rewardType,
		user_id,
		amount,
		to
	}
}