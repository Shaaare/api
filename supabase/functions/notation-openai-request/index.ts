import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { openaiAnalysis } from './utils/openai-analysis.ts'
import { openaiScoring } from './utils/openai-scoring.ts'

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `notation-openai-request` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		const reqData = await req.json()
		logger.debug({ type: reqData.type })

		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		let response: any
		if (reqData.type === 'analysis') response = await openaiAnalysis({ ...reqData, logger })
		else if (reqData.type === 'scoring') response = await openaiScoring({ ...reqData, logger })
		else return logger.fatalError(ErrorCodes.openai_not_implemented, `Request type ${reqData.type} not implemented.`)

		logger.success({ response })

		return new Response(
			JSON.stringify(response),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})


