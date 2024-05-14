import { isAddress } from 'npm:ethers@6.12.1'
import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { PostRecord, TxType } from '../utils/types/common-types.ts'
import { IPrepareRewardResponse, IRewardRequest } from './index.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { UserRecord } from '../utils/types/common-types.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const NOTATION_SCORE_MAX = parseInt(Deno.env.get('NOTATION_SCORE_MAX') || '0')

const verifyPostRewardable = ({
	id,
	user_id,
	media_url,
	moderation,
	score,
	has_user_approval,
}: PostRecord, logger: Logger): boolean => {
	let isRewardable = true

	/** Check user approved */
	if (!has_user_approval) {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${id} not approved by user ${user_id}.`)
		isRewardable = false
	}

	/** Check moderation */
	if (moderation !== 'approved' ) {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${id} not approved by the moderation.`)
		isRewardable = false
	}

	/** Chek media_url */
	if(!media_url || media_url === '') {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${id} haven't media url.`)
		isRewardable = false
	}

	/** Check score */
	if (score === null || score === undefined) {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${id} haven't score.`)
		isRewardable = false
	}

	/** Check score >= at NOTATION_SCORE_MIN */
	if(score && score < NOTATION_SCORE_MIN) {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${id} score lower than ${NOTATION_SCORE_MIN}.`)
		isRewardable = false
	}

	/** Check score <= at NOTATION_SCORE_MAX */
	if(score && score > NOTATION_SCORE_MAX) {
		logger.warn(ErrorCodes.parameter_invalid, `Post ${id} score higher than ${NOTATION_SCORE_MAX}.`)
		isRewardable = false
	}

	return isRewardable
}

export async function preparePostReward({ type, table, record, old_record }: IRewardRequest, logger: Logger): Promise<IPrepareRewardResponse> {
	const rewardType: TxType = 'reward_post'

	const NEW_POST = record as PostRecord
	const OLD_POST = old_record as PostRecord

	const { id, user_id, score } = NEW_POST

	if (table !== 'post') throw new Error(`Post reward: ${table} is not a valid table.`)
	if (type !== 'UPDATE') throw new Error(`Post ${id} reward only on row update.`)
	if (OLD_POST.has_user_approval === NEW_POST.has_user_approval) throw new Error(`Post ${id} approval status not changed.`)
	if (!verifyPostRewardable(NEW_POST, logger)) throw new Error(`Post ${id} not rewardable.`)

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

	/** Check IF already rewarded */
	const transactions = await supabaseService
		.from('transaction')
		.select('id, hash')
		.eq('post_id', id)
		.eq('type', 'reward_post')
		.in('status', ['success', 'pending'])
	if(transactions.data && transactions.data.length > 0) {
		const hashList: string[] = []
		transactions.data.forEach(transaction => {
			if (transaction.hash) hashList.push(transaction.hash)
		})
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
		amount: score,
		to: userWallet?.address,
	}
}
