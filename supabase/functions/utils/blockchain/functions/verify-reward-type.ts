import { Database } from '../../database/types/database.types.ts';

export const verifyRewardType = (type: Database['public']['Enums']['tx_type'] | null | undefined): boolean => {
	return type === 'reward_kyc' || type === 'reward_post' || type === 'reward_profile_pic'
}