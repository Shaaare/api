import { isAddress } from 'npm:ethers@6.9.1'
import { RewardType } from '../utils/blockchain/enums/reward-type.ts'
import { verifyRewardType } from '../utils/blockchain/functions/verify-reward-type.ts'
import { createUserClient, supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { parseRequest } from '../utils/functions/parse-request.ts'

const BLOCKCHAIN_CLAIM_TOKEN_KYC = Deno.env.get('BLOCKCHAIN_CLAIM_TOKEN_KYC') || ''
const BLOCKCHAIN_CLAIM_TOKEN_MAX = Deno.env.get('BLOCKCHAIN_CLAIM_TOKEN_MAX') || ''

export interface IClaimRequest {
	type: RewardType
  id?: number // for reward_post
}

export interface IClaimResponse {
	hash: string
}

Deno.serve(async (req) => {
	const { type, id } = await parseRequest<IClaimRequest>(req)
	if (!type) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing type.')
	if (!verifyRewardType(type)) return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid type.')
	if (type === RewardType.reward_post && !id) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing id.')

	/** Load user client */
	const userClient = createUserClient(req)
	if (!userClient) return ErrorResponse(ErrorCodes.auth_not_authenticated, 'Unauthorized.')
	
	/** Authenticated user data */
	const authUserData = await userClient.auth.getUser()
	if (authUserData.error) {
		console.error(authUserData.error)
		return ErrorResponse(ErrorCodes.auth_not_authenticated, 'Unauthorized.')
	}

	/** User wallet */
	const walletResponse = await userClient.from('wallet').select('address, user_id').eq('user.auth_id', authUserData.data.user.id).single()
	const to = walletResponse.data?.address
	const user_id = walletResponse.data?.user_id
	if (!isAddress(to)) return ErrorResponse(ErrorCodes.blockchain_wallet_invalid, `User ${user_id}: invalid wallet address.`)
	if (!user_id) {
		console.error(ErrorCodes.access_unauthorized, `user_id not found for user ${authUserData.data.user.id}.`)
		return ErrorResponse(ErrorCodes.access_unauthorized, 'Unauthorized.')
	}

	/** Amount */
	let amount = 0

	// Post amount
	if (type === RewardType.reward_post && !id) {
		const postResponse = await userClient
			.from('post')
			.select('score')
			.eq('id', id as number)
			.eq('user_id', user_id)
			.single()
			
		if (!postResponse?.data?.score) return ErrorResponse(ErrorCodes.parameter_invalid, `User ${user_id}: invalid post id.`)
		amount = postResponse.data.score
	}
	
	// Profile pic amount
	if (type === RewardType.reward_profile_pic) {
		const profilePicResponse = await userClient
			.from('user')
			.select('profile_pic_score')
			.eq('id', user_id)
			.single()
			
		if (!profilePicResponse?.data?.profile_pic_score) return ErrorResponse(ErrorCodes.parameter_invalid, `User ${user_id}: invalid profile pic.`)
		amount = profilePicResponse.data.profile_pic_score
	}

	// KYC Amount
	if (type === RewardType.reward_kyc) {
		amount = parseFloat(BLOCKCHAIN_CLAIM_TOKEN_KYC)
	}
	
	/** Invalid amount */
	if (amount === 0) return ErrorResponse(ErrorCodes.blockchain_invalid_amount, `User ${user_id}: invalid amount with value ${amount}.`)
	
	/** Amount limited to maximum value */
	const maxAmount = parseFloat(BLOCKCHAIN_CLAIM_TOKEN_MAX)
	if (amount > maxAmount) amount = maxAmount

	supabaseService.functions.invoke('reward', {
		body: {
			user_id,
			type,
			to,
			amount
		},
	})

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})