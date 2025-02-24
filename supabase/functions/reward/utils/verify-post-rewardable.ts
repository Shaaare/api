import { ErrorCodes } from '../../utils/error/codes.error.ts'
import { Logger } from '../../utils/error/logger.ts'
import { PostRecord } from '../../utils/types/common-types.ts'

const NOTATION_SCORE_MIN = parseInt(Deno.env.get('NOTATION_SCORE_MIN') || '0')
const NOTATION_SCORE_MAX = parseInt(Deno.env.get('NOTATION_SCORE_MAX') || '0')

export const verifyPostRewardable = (
	{
		id,
		user_id,
		media_url,
		moderation,
		score,
		has_user_approval,
	}: PostRecord,
	logger: Logger,
): boolean => {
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