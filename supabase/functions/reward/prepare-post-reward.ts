import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { PostRecord, RewardType } from '../utils/types/common-types.ts'
import { IRewardRequest } from './index.ts'

interface IPreparePostResponse {
	rewardType: RewardType | undefined
	user_id: number
	amount: number | null | undefined
	to: string | undefined
}

const verifyPostRewardable = (currentPost: PostRecord): boolean => {
	let isRewardable = false
	if (currentPost.score && currentPost.score > 0 && currentPost.moderation === null) {
		isRewardable = true
	}
	return isRewardable
}

export async function preparePostReward({ type, table, record, old_record }: IRewardRequest): Promise<IPreparePostResponse> {
	if (table !== 'post') throw new Error('Invalid table.')
	
	let rewardType: RewardType | undefined = undefined
	let user_id: number | undefined = undefined
	let amount: number | null | undefined = undefined
	let to: string | undefined = undefined  


	if (table === 'post') {
		const currentPost = record as PostRecord
		const oldPost = old_record as PostRecord

		// Verify if the post has an updated media
		if (currentPost.media_url === null) throw new Error('No media to check.')

		if (type !== 'UPDATE') throw new Error('Invalid type.')
		if (oldPost.media_url === currentPost.media_url) {
			throw new Error('No media to check.')
		}
		
		if (!verifyPostRewardable(currentPost)) {
			throw new Error('Post not rewardable.')
		}

		const userWallet = await getUserWallet(currentPost.user_id, supabaseService)

		rewardType = 'reward_post'
		user_id = currentPost.user_id
		to = userWallet?.address
		amount = currentPost.score
	}
	
	return {
		rewardType,
		user_id,
		amount,
		to
	}
}