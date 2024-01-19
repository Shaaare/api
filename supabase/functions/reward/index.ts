import { isAddress, parseEther } from 'npm:ethers@6.9.1'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { parseRequest } from '../utils/functions/parse-request.ts'
import { XKOContract } from '../utils/blockchain/contracts/xko-contract.ts'
import { xkoRelayer } from '../utils/blockchain/relayers/xko-relayer.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { RewardType } from '../utils/blockchain/enums/reward-type.ts'
import { getBlockchainName } from '../utils/blockchain/functions/get-blockchain-name.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { verifyRewardType } from '../utils/blockchain/functions/verify-reward-type.ts'

export interface IRewardRequest {
	user_id: number
	type: RewardType
	to: string
	amount: number
}

export interface IRewardResponse {
	hash: string
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return ErrorResponse(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

	const { user_id, type, to, amount } = await parseRequest<IRewardRequest>(req)
	/** Check if request is valid */
	if (!user_id) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing user_id.')
	if (!type) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing type.')
	if (!verifyRewardType(type)) return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid type.')
	if (!to) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing to address.')
	if (!isAddress(to)) return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid to address.')
	if (!amount) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing amount.')
	if (typeof amount !== 'number') return ErrorResponse(ErrorCodes.parameter_invalid, 'Amount must be a float.')

	try {
		/** Check IF profile pic already rewarded  */
		if (type === RewardType.reward_profile_pic) {
			const transaction = await supabaseService.from('transaction').select('hash').eq('user_id', user_id).eq('type', RewardType.reward_profile_pic).single()
			if (transaction && transaction.data?.hash) return ErrorResponse(ErrorCodes.parameter_invalid, `User ${user_id}: profile pic reward already sent.`)
		}
		/** Check IF kyc alredy rewarded */
		if (type === RewardType.reward_kyc) {
			const transaction = await supabaseService.from('transaction').select('hash').eq('user_id', user_id).eq('type', RewardType.reward_kyc).single()
			if (transaction && transaction.data?.hash) return ErrorResponse(ErrorCodes.parameter_invalid, `User ${user_id}: kyc reward already sent.`)
		}
		
		/** Check IF user have less than 3 posts today (0h0m0s -> 23h59m59s) */
		const postsToday = await supabaseService
			.from('post')
			.select('id, transaction.hash')
			.eq('user_id', user_id)
			.eq('transaction.user_id', user_id)
			.eq('transaction.type', RewardType.reward_post)
			.in('transaction.status', ['success', 'pending'])
			.gte('created_at', new Date().toISOString().split('T')[0])
			.lte('created_at', new Date().toISOString().split('T')[0] + 'T23:59:59.999999')
		if (postsToday.error) return ErrorResponse(ErrorCodes.db_select_failed, postsToday.error.message)
		if (postsToday.data?.length >= 3) return ErrorResponse(ErrorCodes.parameter_invalid, `User ${user_id} have already 3 rewards today.`)
		

		/** XKO Transfert */
		const xko = new XKOContract()
		const sent_at = new Date().toISOString()
		const amountBigint = parseEther(amount.toString())
		const tx = await xko.transfer(xkoRelayer, to, amountBigint)
		if (!tx) return ErrorResponse(ErrorCodes.blockchain_tx_failed, 'Error sending transaction to blockchain.')

		console.info({ tx })

		/** Save transaction to database */
		const chain_id = parseInt((await xko.chainId()).toString())
		const network_name = getBlockchainName(chain_id)
		const token_symbol = await xko.symbol()
		const insertResponse = await supabaseService.from('transaction').insert({
			user_id,
			network_name,
			type,
			chain_id,
			hash: tx.hash,
			status: 'pending',
			contract_address: xko.address,
			token_symbol,
			from: xkoRelayer.address,
			to,
			amount,
			created_at: sent_at,
			updated_at: sent_at,
			sent_at,
		}).select()
	
		const { data, error } = insertResponse
		const transaction = data? data[0] : undefined
	
		/** Error response */
		if (error) console.error(ErrorCodes.db_insert_failed, insertResponse.error.message)
		if (!transaction) console.error(ErrorCodes.db_insert_failed, 'Inserting transaction in database as failed.')
	
	} catch (e) {
		console.error(ErrorCodes.internal_server_error, e)
	}

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})

