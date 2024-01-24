import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { PostRecord, TxType } from '../utils/types/common-types.ts'
import { IPrepareRewardResponse, IRewardRequest } from './index.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')

const verifyPostRewardable = (currentPost: PostRecord): boolean => {
	let isRewardable = true
	
	/** Check status */
	if (currentPost.status !== 'published') {
		console.error(`Post ${currentPost.id} not published.`)
		isRewardable = false
	}

	/** Check user approved */
	if (!currentPost.has_user_approval) {
		console.error(`Post ${currentPost.id} not approved by user ${currentPost.user_id}.`)
		isRewardable = false
	}

	/** Check moderation */
	if (currentPost.moderation !== 'approved' ) {
		console.error(`Post ${currentPost.id} not approved by the moderation.`)
		isRewardable = false
	}

	/** Check score */
	if (currentPost.score === null || currentPost.score === undefined) {
		console.error(`Post ${currentPost.id} haven't score.`)
		isRewardable = false
	}

	/** Check score >= at NOTATION_SCORE_MIN */
	if(currentPost.score && currentPost.score < NOTATION_SCORE_MIN) {
		console.error(`Post ${currentPost.id} score lower than ${NOTATION_SCORE_MIN}.`)
		isRewardable = false
	}

	/** Check moderation status */
	if (currentPost.moderation !== 'approved' ) {
		console.error(`Post ${currentPost.id} not approved by the moderation.`)
		isRewardable = false
	}

	return isRewardable
}

export async function preparePostReward({ type, table, record, old_record }: IRewardRequest): Promise<IPrepareRewardResponse> {	
	let rewardType: TxType | undefined = undefined
	let post_id: number | undefined = undefined
	let user_id: number | undefined = undefined
	let amount: number | null | undefined = undefined
	let to: string | undefined = undefined  

	const currentPost = record as PostRecord
	const oldPost = old_record as PostRecord

	if (table !== 'post') throw new Error(`Post reward: ${table} is not valid table.`)
	if (type !== 'UPDATE') throw new Error(`Post ${currentPost.id} reward only on row update.`)
	if (oldPost.has_user_approval === currentPost.has_user_approval) throw new Error(`Post ${currentPost.id} approval status not changed.`)
	if (!currentPost.has_user_approval) throw new Error(`Post ${currentPost.id} not approved by user.`)
	if (currentPost.media_url === null) throw new Error(`Post ${currentPost.id} haven't media url.`)	
	if (!verifyPostRewardable(currentPost)) throw new Error(`Post ${currentPost.id} not rewardable.`)

	const userWallet = await getUserWallet(currentPost.user_id, supabaseService)

	rewardType = 'reward_post'
	post_id = currentPost.id
	user_id = currentPost.user_id
	to = userWallet?.address
	amount = currentPost.score
	
	return {
		rewardType,
		post_id,
		user_id,
		amount,
		to
	}
}