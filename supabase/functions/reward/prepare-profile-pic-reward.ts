import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { RewardType, UserRecord } from '../utils/types/common-types.ts'
import { IRewardRequest } from './index.ts'

interface IPrepareUserResponse {
	rewardType: RewardType | undefined
	user_id: number
	amount: number | null | undefined
	to: string | undefined
}

const verifyUserRewardable = (currentUser: UserRecord): boolean => {
	let isRewardable = false
	if (currentUser.profile_pic_score && currentUser.profile_pic_score > 0) {
		isRewardable = true
	}
	return isRewardable
}

export async function prepareProfilePicReward({ table, record, old_record }: IRewardRequest): Promise<IPrepareUserResponse> {
	if (table !== 'user') throw new Error('Invalid table.')

	let rewardType: RewardType | undefined = undefined
	let user_id: number | undefined = undefined
	let amount: number | null | undefined = undefined
	let to: string | undefined = undefined

	const currentUser = record as UserRecord
	const oldUser = old_record as UserRecord

	if (currentUser.profile_pic === null) throw new Error('Profile picture not set.')
	if (oldUser.profile_pic === currentUser.profile_pic) throw new Error('Profile picture not changed.')
	if (!verifyUserRewardable(currentUser)) throw new Error('User not rewardable.')

	const userWallet = await getUserWallet(currentUser.id, supabaseService)

	rewardType = 'reward_profile_pic'
	user_id = currentUser.id
	to = userWallet?.address
	amount = currentUser.profile_pic_score

	return {
		rewardType,
		user_id,
		amount,
		to
	}
}