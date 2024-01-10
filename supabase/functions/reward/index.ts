import { ErrorResponse } from '../utils/error/error-response.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { parseRequest } from '../utils/functions/parse-request.ts'
import { XKOContract } from '../utils/blockchain/contracts/xko-contract.ts'
import { xkoRelayer } from '../utils/blockchain/relayers/xko-relayer.ts';

export interface IRewardRequest {
	to: string;
	amount: number;
}

export interface IRewardResponse {
	hash: string;
}

Deno.serve(async (req) => {
	const { to, amount } = await parseRequest<IRewardRequest>(req)
	if (!to) return ErrorResponse(ErrorCodes.wrong_data_parameter, 'Missing to address.')
	if (!amount) return ErrorResponse(ErrorCodes.wrong_data_parameter, 'Missing amount.')

	const xko = new XKOContract()
	const tx = await xko.transfer(xkoRelayer, to, amount)
	if (!tx) return ErrorResponse(ErrorCodes.tx_failed, 'Error sending transaction to blockchain.')

	// // TODO: Save transaction to database
	// const currency = await xko.symbol()
	// const insertResponse = await supabase.from('transaction').insert({
	// 	chainId: chainId.toString(),
	// 	contract_address: contractAddress,
	// 	function: 'transfer',
	// 	from,
	// 	to,
	// 	status: 'pending',
	// 	amount: formatEther(amount),
	// 	currency,
	// 	sent_at: sentAt,
	// }).select()
	// if (!insertResponse) return ErrorResponse(ErrorCodes.internal, 'Error inserting transaction to database.')

	const res: IRewardResponse = {
		hash: tx.hash,
	}

	return new Response(
		JSON.stringify(res),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})

