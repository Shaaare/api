import { isAddress, parseEther } from 'npm:ethers@6.9.1'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { XKOContract } from '../utils/blockchain/contracts/xko-contract.ts'
import { xkoRelayer } from '../utils/blockchain/relayers/xko-relayer.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { getBlockchainName } from '../utils/blockchain/functions/get-blockchain-name.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { verifyRewardType } from '../utils/blockchain/functions/verify-reward-type.ts'
import { KycRecord, PostRecord, TxType, UserRecord } from '../utils/types/common-types.ts'
import { preparePostReward } from './prepare-post-reward.ts'
import { prepareProfilePicReward } from './prepare-profile-pic-reward.ts'
import { prepareKycReward } from './prepare-kyc-reward.ts'

console.log('Start `reward` EF')

const BLOCKCHAIN_REWARD_KYC = parseFloat(Deno.env.get('BLOCKCHAIN_REWARD_KYC') || '0')
const BLOCKCHAIN_REWARD_MAX = parseFloat(Deno.env.get('BLOCKCHAIN_REWARD_MAX') || '0')

export interface IRewardRequest {
	type: 'UPDATE'
	table: 'post' | 'user' | 'kyc'
	record: PostRecord | UserRecord | KycRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord | KycRecord
}

export interface IPrepareRewardResponse {
	rewardType: TxType | undefined
	post_id?: number
	user_id: number
	amount: number | null | undefined
	to: string | undefined
}

const verifyTable = (table: string): boolean => {
	return table === 'post' || table === 'user' || table === 'kyc'
}

const verifyAmount = (rewardType: TxType, amount: number): boolean => {
	if (rewardType === 'reward_profile_pic') {
		return amount <= BLOCKCHAIN_REWARD_MAX
	} else if (rewardType === 'reward_post') {
		return amount <= BLOCKCHAIN_REWARD_MAX
	} else if (rewardType === 'reward_kyc') {
		return amount <= BLOCKCHAIN_REWARD_KYC
	} else {
		return false
	}
}

Deno.serve(async (req) => {
	const isServiceRole = await verifyServiceRole(req)
	if (!isServiceRole) return ErrorResponse(ErrorCodes.auth_not_authenticated, 'Unauthorized.', 401)

	try {
		const { type, table, record, old_record, schema } = await req.json() as IRewardRequest

		/** Check type */
		if (!type) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing type.', 400)

		/** Check is valid table */
		if (!table) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing table.', 400)
		if (!verifyTable(table)) return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid table.', 400)

		/** Check records */
		if (!record) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing record.', 400)
		if (!old_record) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing old_record.', 400)

		/** Check schema */
		if (!schema) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing schema.', 400)
		if (schema !== 'public') return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid schema.', 400)

		let rewardValues: IPrepareRewardResponse

		/** Prepare reward_post */
		if (table === 'post') {
			const OLD = old_record as PostRecord
			rewardValues = await preparePostReward({ type, table, record, old_record, schema })
			
			/** Check IF user have less than 3 posts today (0h0m0s -> 23h59m59s) */
			const postsToday = await supabaseService
				.from('post')
				.select('id, transaction!inner(hash)')
				.eq('user_id', rewardValues.user_id)
				.eq('transaction.user_id', rewardValues.user_id)
				.eq('transaction.type', 'reward_post')
				.in('transaction.status', ['success', 'pending'])
				.gte('created_at', new Date().toISOString().split('T')[0])
				.lte('created_at', new Date().toISOString().split('T')[0] + 'T23:59:59.999999')
			if (postsToday.error) return ErrorResponse(ErrorCodes.db_select_failed, postsToday.error.message)
			if (postsToday.data?.length >= 3) return ErrorResponse(ErrorCodes.parameter_invalid, `User ${rewardValues.user_id} have already 3 rewards today.`)

			/** Check IF already rewarded */
			const transactions = await supabaseService
				.from('transaction')
				.select('id, hash')
				.eq('post_id', OLD.id)
				.eq('type', 'reward_post')
				.in('status', ['success', 'pending'])
			if(transactions.data && transactions.data.length > 0) {
				transactions.data.forEach(transaction => {
					console.info(`Post ${OLD.id} already rewarded with transaction ${transaction.id}, ${transaction.hash}`)
				})				
				return ErrorResponse(ErrorCodes.blockchain_unauthorized, `Post ${OLD.id}: reward already sent.`)
			}
		}

		/** Prepare reward_profile_pic */
		else if (table === 'user') {
			const OLD = old_record as UserRecord
			rewardValues = await prepareProfilePicReward({ type, table, record, old_record, schema })			
			
			/** Check IF profile pic already rewarded  */
			const transactions = await supabaseService
				.from('transaction')
				.select('id, hash')
				.eq('user_id', rewardValues.user_id)
				.eq('type', 'reward_profile_pic')
			if (transactions.data && transactions.data.length > 0) {
				transactions.data.forEach(transaction => {
					console.info(`Post ${OLD.id} already rewarded with transaction ${transaction.id}, ${transaction.hash}`)
				})				
				return ErrorResponse(ErrorCodes.parameter_invalid, `User ${rewardValues.user_id}: profile pic reward already sent.`)
			}
		}

		/** Prepare reward_kyc */
		else if (table === 'kyc') {
			const OLD = old_record as KycRecord
			rewardValues = await prepareKycReward({ type, table, record, old_record, schema })

			/** Check IF kyc alredy rewarded */
			const transactions = await supabaseService
				.from('transaction')
				.select('id, hash')
				.eq('user_id', rewardValues.user_id)
				.eq('type', 'reward_kyc')
			if (transactions.data && transactions.data.length > 0) {
				transactions.data.forEach(transaction => {
					console.info(`User ${OLD.user_id} on Kyc ${OLD.id} already rewarded with transaction ${transaction.id}, ${transaction.hash}`)
				})				
				return ErrorResponse(ErrorCodes.parameter_invalid, `User ${rewardValues.user_id}: kyc reward already sent.`)
			}
		}
	
		/** Prepare invalid */
		else {
			console.error(`Invalid table '${table}'.`)
			return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
		}

		/** Check is valid reward values */
		const { user_id, rewardType, post_id, to, amount } = rewardValues
		if (!user_id) {
			console.error('Missing user_id.')
			return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
		}
		if (!rewardType) {
			console.error('Missing reward type.')
			return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
		}
		if (!verifyRewardType(rewardType)) {
			console.error('Invalid reward type.')
			return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
		}
		if (!to) {
			console.error('Missing to address.')
			return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
		}
		if (!isAddress(to)) {
			console.error('Invalid to address.')
			return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
		}
		if (!amount) {
			console.error('Missing amount.')
			return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
		}
		if (!verifyAmount(rewardType, amount)) {
			console.error('Amount exceeds max value.')
			return ErrorResponse(ErrorCodes.unauthorized, 'Unauthorized', 401)
		}

		try {
			console.info(`Reward (${rewardType}) ${amount} to ${to} on ${table} with id ${post_id || user_id}`)
			if (table === 'post' && post_id) {
				const updateStatusResponse = await supabaseService.from('post').update({
					status: 'published',
				}).eq('id', post_id).select()
				if (!updateStatusResponse) return ErrorResponse(ErrorCodes.db_update_failed, 'Error updating post status.')
				if (updateStatusResponse.error) return ErrorResponse(ErrorCodes.db_update_failed, updateStatusResponse.error.message)
				if (updateStatusResponse.data?.length === 0) return ErrorResponse(ErrorCodes.db_update_failed, 'Post not found.')
				console.info(`Post ${post_id} has published.`)
			}

			/** XKO Transfert */
			const xko = new XKOContract()
			const sent_at = new Date().toISOString()
			const amountBigint = parseEther(amount.toString())
			const tx = await xko.transfer(xkoRelayer, to, amountBigint)
			if (!tx) return ErrorResponse(ErrorCodes.blockchain_tx_failed, 'Error sending transaction to blockchain.')

			console.info({ user_id, post_id, tx })

			/** Save transaction to database */
			const chain_id = parseInt((await xko.chainId()).toString())
			const network_name = getBlockchainName(chain_id)
			const token_symbol = await xko.symbol()
			const insertResponse = await supabaseService
				.from('transaction')
				.insert({
					user_id,
					network_name,
					type: rewardType,
					post_id,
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
				})
				.select()
	
			const { data, error } = insertResponse
			const transaction = data? data[0] : undefined
	
			/** Error response */
			if (error) console.error(ErrorCodes.db_insert_failed, insertResponse.error.message)
			if (!transaction) console.error(ErrorCodes.db_insert_failed, 'Insertion of the transaction into the database has failed.')
	
		} catch (e) {
			console.error(ErrorCodes.internal_server_error, e)
		}
	} catch(e) {
		return ErrorResponse(ErrorCodes.internal_server_error, e, 500)
	}

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})

