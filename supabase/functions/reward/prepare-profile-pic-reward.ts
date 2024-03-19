import { isAddress } from 'npm:ethers@6.11.1'
import { getUserWallet } from '../utils/blockchain/functions/get-user-wallet.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { TxType, UserRecord } from '../utils/types/common-types.ts'
import { IPrepareRewardResponse, IRewardRequest } from './index.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const NOTATION_SCORE_MAX = parseInt(Deno.env.get('NOTATION_SCORE_MAX') || '0')

const verifyUserRewardable = ({
	id,
	profile_pic,
	profile_pic_moderation,
	profile_pic_score,
	has_user_approval,
}: UserRecord, logger: Logger): boolean => {
	let isRewardable = true
	
	/** Check user approval */
	if (!has_user_approval) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id}: not approved profile picture.`)
		isRewardable = false
	}

	/** Check profile picture */
	else if (!profile_pic || profile_pic === '') {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id}: haven't profile picture.`)
		isRewardable = false
	}

	/** Check profile picture moderation */
	else if (!profile_pic_moderation || profile_pic_moderation !== 'approved') {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id}: profile picture not approved by moderation.`)
		isRewardable = false
	}

	/** Check profile picture score */
	else if (profile_pic_score === null || profile_pic_score === undefined) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id}: profile picture score ${profile_pic_score} not valid.`)
		isRewardable = false
	}

	/** Check score >= at NOTATION_SCORE_MIN */
	else if (profile_pic_score && profile_pic_score < NOTATION_SCORE_MIN) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id}: profile_pic_score lower than ${NOTATION_SCORE_MIN}.`)
		isRewardable = false
	}

	else if (profile_pic_score && profile_pic_score > NOTATION_SCORE_MAX) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id}: profile_pic_score higher than ${NOTATION_SCORE_MAX}.`)
		isRewardable = false
	}

	return isRewardable
}

export async function prepareProfilePicReward({ type, table, record, old_record }: IRewardRequest, logger: Logger): Promise<IPrepareRewardResponse> {
	const rewardType: TxType = 'reward_profile_pic'

	const NEW_USER = record as UserRecord
	const OLD_USER = old_record as UserRecord

	const { id, profile_pic, profile_pic_score } = NEW_USER

	if (table !== 'user') throw new Error(`Profile picture reward: ${table} is not valid table.`)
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

	return {
		rewardType,
		user_id: id,
		amount: profile_pic_score,
		to: userWallet.address
	}
}