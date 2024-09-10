const BLOCKCHAIN_BALANCE_CHECK_TIME_INTERVAL = parseInt(Deno.env.get('BLOCKCHAIN_BALANCE_CHECK_TIME_INTERVAL') || '3600') * 1000 // 1 hour  by default

export const isTimeLimitElapsed = (lastCheckDate: string) => {
	let isTrue = false
	if (!lastCheckDate) isTrue = true
	else {
		const lastCheck = new Date(lastCheckDate).getTime()
		const limit = Date.now() - BLOCKCHAIN_BALANCE_CHECK_TIME_INTERVAL
		isTrue = lastCheck < limit
	}
	return isTrue
}