import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { TxType, UserRecord } from '../utils/types/common-types.ts'
import { IPrepareRewardResponse, IRewardRequest } from './index.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')

const verifyUserRewardable = (currentUser: UserRecord): boolean => {
	let isRewardable = true
	
	/** Check user approval */
	if (!currentUser.has_user_approval) {
		console.error(`User ${currentUser.id} not approved.`)
		isRewardable = false
	}

	/** Check profile picture */
	if (!currentUser.profile_pic || currentUser.profile_pic === '') {
		console.error(`User ${currentUser.id} haven't profile picture.`)
		isRewardable = false
	}

	/** Check profile picture moderation */
	if (!currentUser.profile_pic_moderation || currentUser.profile_pic_moderation !== 'approved') {
		console.error(`User ${currentUser.id} profile picture not approved.`)
		isRewardable = false
	}

	/** Check profile picture score */
	if (currentUser.profile_pic_score === null || currentUser.profile_pic_score === undefined) {
		console.error(`User ${currentUser.id} profile picture score not valid.`)
		isRewardable = false
	}

	/** Check score >= at NOTATION_SCORE_MIN */
	if(currentUser.profile_pic_score && currentUser.profile_pic_score < NOTATION_SCORE_MIN) {
		console.error(`User ${currentUser.id} profile_pic_score lower than ${NOTATION_SCORE_MIN}.`)
		isRewardable = false
	}

	return isRewardable
}

export async function prepareProfilePicReward({ table, record, old_record }: IRewardRequest): Promise<IPrepareRewardResponse> {
	let rewardType: TxType | undefined = undefined
	let user_id: number | undefined = undefined
	let amount: number | null | undefined = undefined
	let to: string | undefined = undefined

	const currentUser = record as UserRecord
	const oldUser = old_record as UserRecord

	if (table !== 'user') throw new Error(`Profile picture reward: ${table} is not valid table.`)
	if (currentUser.profile_pic === null) throw new Error(`Profile picture not set for user ${currentUser.id}.`)
	if (oldUser.has_user_approval === currentUser.has_user_approval) throw new Error(`'has_user_approval' not changed for user ${currentUser.id}.`)
	if (!verifyUserRewardable(currentUser)) throw new Error(`Profile picture not rewardable for user ${currentUser.id}.`)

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