import { isValidSignatureForStringBody } from '../utils/blockchain/alchemy/webhooksUtil.ts'
import { parseRequest } from '../utils/functions/parse-request.ts'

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
	
	console.log('ip', ip)
	console.log('signature', alchemySignature)

	/** Check autorization */
	const isValidSignature = isValidSignatureForStringBody(JSON.stringify(request), alchemySignature, BLOCKCHAIN_HOOK_SIGNING_KEY)
	if (!isValidSignature) {
		console.error(`Signature not authorized: ${alchemySignature}`)
		isAccepted = false
	}

	if (!isValidIp(ip)) {
		console.error(`IP not authorized: ${ip}`)
		isAccepted = false
	}
	if (request.webhookId !== BLOCKCHAIN_HOOK_REWARD) {
		console.error(`WebhookId not authorized: ${request.webhookId}`)
		isAccepted = false
	}
	if (request.type !== 'MINED_TRANSACTION') {
		console.error(`Type not authorized: ${request.type}`)
		isAccepted = false
	}

	/** Return empty response with status 200 */
	if (!isAccepted) {
		return new Response(
			JSON.stringify(null),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	}
	

	console.log(request)
	console.log('gas', request.event.transaction.gas)

	// TODO: save transaction to database

	return new Response(
		JSON.stringify({}),
		{ headers: { 'Content-Type': 'application/json' } },
	)
})