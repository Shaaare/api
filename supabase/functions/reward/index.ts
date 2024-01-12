import { isAddress } from 'npm:ethers@6.9.1'
import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { parseRequest } from '../utils/functions/parse-request.ts'
import { XKOContract } from '../utils/blockchain/contracts/xko-contract.ts'
import { xkoRelayer } from '../utils/blockchain/relayers/xko-relayer.ts'
import { supabase } from '../utils/database/supabase-client.ts'
import { Database } from '../utils/database/types/database.types.ts'

export interface IRewardRequest {
	user_id: number;
	to: string;
	amount: number;
}

export interface IRewardResponse {
	hash: string;
}

Deno.serve(async (req) => {
	const { user_id, to, amount } = await parseRequest<IRewardRequest>(req)
	if (!user_id) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing user_id.')
	if (!to) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing to address.')
	if (!isAddress(to)) return ErrorResponse(ErrorCodes.parameter_invalid, 'Invalid to address.')
	if (!amount) return ErrorResponse(ErrorCodes.parameter_invalid, 'Missing amount.')
	if (typeof amount !== 'number') return ErrorResponse(ErrorCodes.parameter_invalid, 'Amount must be a float.')

	const xko = new XKOContract()
	const sent_at = new Date().toISOString()
	const tx = await xko.transfer(xkoRelayer, to, amount)
	if (!tx) return ErrorResponse(ErrorCodes.blockchain_tx_failed, 'Error sending transaction to blockchain.')

	console.info({ tx })

	// TODO: reward type from request
	// TODO: Save transaction to database
	// const chain_id = parseInt((await xko.chainId()).toString())
	const token_symbol = await xko.symbol()
	// const fees = parseInt((tx.gasLimit * tx.gasPrice).toString())
	const insertResponse = await supabase.from('transaction').insert({
		user_id: 17,
		network_name: 'polygon',
		type: 'reward_post',
		chain_id: 80001,
		hash: tx.hash,
		status: 'pending',
		contract_address: xko.address,
		token_symbol,
		from: xkoRelayer.address,
		to,
		amount: 1.0,
		fees: 0.0,
		created_at: sent_at,
		updated_at: sent_at,
		sent_at,
	}).select()
	console.info({ insertResponse })
	const { data, error } = insertResponse
	const transaction = data? data[0] : undefined
	if (error) return ErrorResponse(ErrorCodes.db_insert_failed, insertResponse.error.message)
	if (!transaction) return ErrorResponse(ErrorCodes.db_insert_failed, 'Inserting transaction in database as failed.')
	
	const response: IRewardResponse = {
		hash: tx.hash,
	}

	return new Response(
		JSON.stringify(response),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})

