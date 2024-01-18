import { RewardType } from '../enums/reward-type.ts'

export const verifyRewardType = (type: string): boolean => {
	return type === RewardType.reward_kyc || type === RewardType.reward_post || type === RewardType.reward_profile_pic
}