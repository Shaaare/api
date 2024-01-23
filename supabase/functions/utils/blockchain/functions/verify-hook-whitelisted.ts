const BLOCKCHAIN_HOOK_IP_WHITELISTED = Deno.env.get('BLOCKCHAIN_HOOK_IP_WHITELISTED') || ''

/** 
 * @dev Alchemy Hook : IP authorized
 * @doc https://docs.alchemy.com/reference/notify-api-quickstart#webhook-ip-addresses
 */
export const verifyHookWhitelisted = (ip: string): boolean => {
	const ipWhitelisted = BLOCKCHAIN_HOOK_IP_WHITELISTED ? JSON.parse(BLOCKCHAIN_HOOK_IP_WHITELISTED) : []
	return ipWhitelisted.includes(ip)
}
