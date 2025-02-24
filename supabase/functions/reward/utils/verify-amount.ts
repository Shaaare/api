import { PromptRecord, TxType } from '../../utils/types/common-types.ts'

const BLOCKCHAIN_REWARD_KYC = parseFloat(Deno.env.get('BLOCKCHAIN_REWARD_KYC') || '0')
const BLOCKCHAIN_REWARD_MAX = parseFloat(Deno.env.get('BLOCKCHAIN_REWARD_MAX') || '0')

type VerifyAmountParams = {
	rewardType: TxType
	prompt?: PromptRecord | null
	amount: number
}

export const verifyAmount = ({ rewardType, prompt, amount }: VerifyAmountParams): boolean => {
	let isValid = false
	switch (rewardType) {
		case 'reward_profile_pic':
			isValid = amount <= BLOCKCHAIN_REWARD_MAX
			break
		case 'reward_post':
			if (prompt) {
				const { reward_amount_max } = prompt
				if (reward_amount_max) {
					isValid = amount <= reward_amount_max
				}
			}
			break
		case 'reward_kyc':
			isValid = amount <= BLOCKCHAIN_REWARD_KYC
	}
	return isValid
}