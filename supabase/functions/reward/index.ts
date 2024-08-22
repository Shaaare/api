import { isAddress, parseEther } from 'npm:ethers@6.12.1'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { getBlockchainName } from '../utils/blockchain/functions/get-blockchain-name.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { verifyRewardType } from '../utils/blockchain/functions/verify-reward-type.ts'
import { KycRecord, PostRecord, TxType, UserRecord } from '../utils/types/common-types.ts'
import { preparePostReward } from './prepare-post-reward.ts'
import { prepareProfilePicReward } from './prepare-profile-pic-reward.ts'
import { prepareKycReward } from './prepare-kyc-reward.ts'
import { Logger } from '../utils/error/logger.ts'
import { initToken } from '../utils/blockchain/contracts/token-init.ts'

const BLOCKCHAIN_DEFAULT_CHAIN_ID = parseInt(Deno.env.get('BLOCKCHAIN_DEFAULT_CHAIN_ID') || '0')
const BLOCKCHAIN_CONTRACT_ADDRESS = Deno.env.get('BLOCKCHAIN_CONTRACT_ADDRESS') || ''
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
	const logger = new Logger()
	logger.debug('Start `reward` EF')

	try {
		/** Requirement security check */
		if (!BLOCKCHAIN_CONTRACT_ADDRESS || !isAddress(BLOCKCHAIN_CONTRACT_ADDRESS)) return logger.fatalError(ErrorCodes.blockchain_invalid_address, 'Invalid contract address.')
		if (!BLOCKCHAIN_DEFAULT_CHAIN_ID || BLOCKCHAIN_DEFAULT_CHAIN_ID === 0) return logger.fatalError(ErrorCodes.blockchain_invalid_chain_id, 'Invalid chain id.')

		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		const { type, table, record, old_record, schema } = await req.json() as IRewardRequest

		/** Check type */
		if (!type) {
			logger.warn(ErrorCodes.parameter_invalid, 'Missing type.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check is valid table */
		if (!table || !verifyTable(table)) {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid table.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check records */
		if (!record || !old_record) {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid records.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Check schema */
		if (!schema || schema !== 'public') {
			logger.warn(ErrorCodes.parameter_invalid, 'Invalid schema.')
			return ErrorResponse(ErrorCodes.parameter_invalid)
		}

		/** Prepare reward */
		let rewardValues: IPrepareRewardResponse
		try {
			if (table === 'post') rewardValues = await preparePostReward({ type, table, record, old_record, schema }, logger)
			else if (table === 'user') rewardValues = await prepareProfilePicReward({ type, table, record, old_record, schema }, logger)
			else if (table === 'kyc') rewardValues = await prepareKycReward({ type, table, record, old_record, schema }, logger)
			else {
				return logger.fatalError(ErrorCodes.unauthorized, `Reward '${table}' not supported.`)
			}
		} catch(e) {
			return logger.fatalWarn(ErrorCodes.unauthorized, e)
		}

		/** Verify is valid reward values */
		const { user_id, rewardType, post_id, to, amount } = rewardValues
		if (!user_id) {
			return logger.fatalError(ErrorCodes.unauthorized, 'Missing user_id.')
		}
		if (!rewardType) {
			return logger.fatalError(ErrorCodes.unauthorized, 'Missing reward type.')
		}
		if (!verifyRewardType(rewardType)) {
			return logger.fatalError(ErrorCodes.unauthorized, 'Invalid reward type.')
		}
		if (!to) {
			return logger.fatalError(ErrorCodes.unauthorized, 'Missing TO: address.')
		}
		if (!isAddress(to)) {
			return logger.fatalError(ErrorCodes.unauthorized, 'Invalid TO: address.')
		}
		if (!amount) {
			return logger.fatalError(ErrorCodes.unauthorized, 'Missing amount.')
		}
		if (!verifyAmount(rewardType, amount)) {
			return logger.fatalError(ErrorCodes.unauthorized, 'Amount exceeds max value.')
		}

		try {
			logger.debug(`Reward (${rewardType}) of ${amount} tokens to ${to} on ${table} with id ${post_id || user_id}`)

			/** Publish post */
			if (table === 'post' && post_id) {
				const updateStatusResponse = await supabaseService
					.from('post')
					.update({
						status: 'published',
					})
					.eq('id', post_id)
					.select()
				if (!updateStatusResponse) return logger.fatalError(ErrorCodes.db_update_failed, 'Error updating post status.')
				if (updateStatusResponse.error) return logger.fatalError(ErrorCodes.db_update_failed, updateStatusResponse.error.message)
				if (updateStatusResponse.data?.length === 0) return logger.fatalError(ErrorCodes.db_update_failed, 'Post not found.')
				logger.success(`Post ${post_id} has published.`)
			}

			/** Token Transfert */
			const token = await initToken({ address: BLOCKCHAIN_CONTRACT_ADDRESS, chainId: BLOCKCHAIN_DEFAULT_CHAIN_ID, logger }) // TODO: Update with SHA-954 - Dynamic prompt
			if (!token) return logger.fatalError(ErrorCodes.blockchain_initiate_failed, `Error initializing token contract ${BLOCKCHAIN_CONTRACT_ADDRESS}.`)
			const { relayer } = token
			const sent_at = new Date().toISOString()
			const amountBigint = parseEther(amount.toString())
			const tx = await token.transfer(relayer, to, amountBigint)
			if (!tx) {
				return logger.fatalError(ErrorCodes.blockchain_tx_failed, `Error sending transaction to blockchain for ${table} ${post_id || user_id}.`)
			}

			logger.debug(`Transaction ${tx.hash} sent to ${to} for ${table} ${post_id || user_id}.`)

			/** Save transaction to database */
			const chain_id = parseInt((await token.chainId()).toString())
			const network_name = getBlockchainName(chain_id)
			const token_symbol = await token.symbol()
			const insertResponse = await supabaseService
				.from('transaction')
				.insert({
					user_id,
					network_name,
					type: rewardType,
					post_id,
					chain_id,
					hash: tx.hash.toLowerCase(),
					status: 'pending',
					contract_address: token.address,
					token_symbol,
					from: relayer.address,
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
			if (error) return logger.fatalError(ErrorCodes.db_insert_failed, insertResponse.error.message)
			if (!transaction) return logger.fatalError(ErrorCodes.db_insert_failed, 'The transaction failed to insert into the database.')

			/** Success */
			logger.success(`Transaction ${transaction.hash} from ${table} ${post_id || user_id} saved to database.`)
		} catch (e) {
			return logger.fatalError(ErrorCodes.internal_server_error, e)
		}
	} catch(e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}

	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})

