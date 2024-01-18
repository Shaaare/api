import { verifySignature } from '../utils/functions/verify-signature.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { parseRequest } from '../utils/functions/parse-request.ts'
import { getTreansactionInfo } from '../utils/blockchain/functions/get-treansaction-info.ts'
import { sendNotification } from '../utils/functions/send-notification.ts'

const BLOCKCHAIN_HOOK_REWARD = Deno.env.get('BLOCKCHAIN_HOOK_REWARD') || ''
const BLOCKCHAIN_HOOK_SIGNING_KEY = Deno.env.get('BLOCKCHAIN_HOOK_SIGNING_KEY') || ''

export interface IRewardWebhookRequest {
	webhookId: string;
	id: string;
	createdAt: string;
	type: string;
	event: {
		appId: string;
		network: string;
		transaction: {
			blockHash: string;
			blockNumber: bigint;
			from: string;
			gas: bigint;
			gasPrice: bigint;
			hash: string;
			input: string;
			nonce: bigint;
			to: string;
			transactionIndex: bigint;
			value: string;
			type: string;
			v: bigint;
			r: string;
			s: string;
		}
	}
}

/** 
 * @dev Alchemy Hook : IP authorized
 * @doc https://docs.alchemy.com/reference/notify-api-quickstart#how-to-set-up-webhooks
 */
const isValidIp = (ip: string): boolean => {
	return ip === '54.236.136.17' || ip === '34.237.24.169'
}

Deno.serve(async (req) => {
	let isAccepted = true
	const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || ''
	const alchemySignature = req.headers.get('x-alchemy-signature') || ''
	const request = await parseRequest<IRewardWebhookRequest>(req)
	
	/** Check hook ip address */
	if (!isValidIp(ip)) {
		console.error(`IP not authorized: ${ip}`)
		isAccepted = false
	}

	/** Check hook id */
	if (request.webhookId !== BLOCKCHAIN_HOOK_REWARD) {
		console.error(`WebhookId not authorized: ${request.webhookId}`)
		isAccepted = false
	}

	/** Check hook type */
	if (request.type !== 'MINED_TRANSACTION') {
		console.error(`Type not authorized: ${request.type}`)
		isAccepted = false
	}

	/** Check alchemy signature */
	const isValidSignature = verifySignature(JSON.stringify(request), alchemySignature, BLOCKCHAIN_HOOK_SIGNING_KEY)
	if (!isValidSignature) {
		console.error(`Signature not authorized: ${alchemySignature}`)
		isAccepted = false
	}

	/** Return empty response with status 200 */
	if (!isAccepted) {
		return new Response(
			JSON.stringify(null),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	}

	try {

		/** Status */
		let status: 'pending' |'success' | 'failed' = 'pending'
		if(request.event?.transaction?.hash) {
			try {
				const tx = await getTreansactionInfo(request.event.transaction.hash)
				if (tx?.status === 1) status ='success'
				else if (tx?.status === 0) status = 'failed'
			} catch (e) {
				console.error(ErrorCodes.internal_error, e.message)
			}
		}

		/** Fees */
		let fees = 0.0
		const transaction = request.event?.transaction || undefined
		const gas = transaction?.gas ? parseFloat((request.event.transaction.gas).toString()) : undefined
		const gasPrice = transaction?.gasPrice? parseFloat((request.event.transaction.gasPrice).toString()) : undefined
		if (gas && gasPrice) fees =  parseFloat((gas * gasPrice).toString())

		/** Save new status of transaction in database */
		const date = new Date().toISOString()
		const updateResponse = await supabaseService.from('transaction').update({
			status,
			fees,
			updated_at: date,
			completed_at: date,
		}).match({
			hash: request.event.transaction.hash,
		}).select()
		const { data, error } = updateResponse
		if (error) console.error(ErrorCodes.db_update_failed, updateResponse.error.message)
		if (!data || data.length === 0) console.error(ErrorCodes.db_update_failed, `Transaction not found for hash: ${request.event.transaction.hash}`)
		if (error || !data || data.length === 0) return new Response(
			JSON.stringify(null),
			{ headers: { 'Content-Type': 'application/json' } },
		)

		/** Notify user */
		if (status === 'success') {
			const { user_id, amount, token_symbol } = data[0]
			const body = `${amount} ${token_symbol} received`
			sendNotification({ record: { user_id, body } }, supabaseService)
				.then((res) => console.log({notification: res}))
				.catch((err) => console.error(ErrorCodes.notification_failed, err))
		}

	} catch (e) {
		console.error(ErrorCodes.internal_error, e)
	}

	/** Response */
	return new Response(
		JSON.stringify('ok'),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})