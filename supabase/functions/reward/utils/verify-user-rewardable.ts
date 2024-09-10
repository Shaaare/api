import { ErrorCodes } from '../../utils/error/codes.error.ts'
import { Logger } from '../../utils/error/logger.ts'
import { UserRecord } from '../../utils/types/common-types.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const NOTATION_SCORE_MAX = parseInt(Deno.env.get('NOTATION_SCORE_MAX') || '0')

export const verifyUserRewardable = ({
	id,
	profile_pic,
	profile_pic_moderation,
	profile_pic_score,
	has_user_approval,
}: UserRecord, logger: Logger): boolean => {
	let isRewardable = true

	/** Check user approval */
	if (!has_user_approval) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id} not approved profile picture.`)
		isRewardable = false
	}

	/** Check profile picture */
	else if (!profile_pic || profile_pic === '') {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id} haven't profile picture.`)
		isRewardable = false
	}

	/** Check profile picture moderation */
	else if (!profile_pic_moderation || profile_pic_moderation !== 'approved') {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id} profile picture not approved by moderation.`)
		isRewardable = false
	}

	/** Check profile picture score */
	else if (profile_pic_score === null || profile_pic_score === undefined) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id} profile picture score ${profile_pic_score} is not valid.`)
		isRewardable = false
	}

	/** Check score >= at NOTATION_SCORE_MIN */
	else if (profile_pic_score && profile_pic_score < NOTATION_SCORE_MIN) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id} profile_pic_score lower than ${NOTATION_SCORE_MIN}.`)
		isRewardable = false
	}

	else if (profile_pic_score && profile_pic_score > NOTATION_SCORE_MAX) {
		logger.warn(ErrorCodes.parameter_invalid, `User ${id} profile_pic_score higher than ${NOTATION_SCORE_MAX}.`)
		isRewardable = false
	}

	return isRewardable
}