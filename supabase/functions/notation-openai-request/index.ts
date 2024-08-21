import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { IAnalysisRequest, IScoringRequest, AIRequestType } from './interfaces/openai-request.interface.ts';
import { openaiAnalysis } from './utils/openai-analysis.ts'
import { openaiScoring } from './utils/openai-scoring.ts'

type NotationOpenAiRequest = IAnalysisRequest | IScoringRequest

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `notation-openai-request` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.auth_not_authenticated, 'Unauthorized.')

		const reqData = await req.json() as NotationOpenAiRequest
		const { type } = reqData
		logger.debug({ type })

		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		let response: any
		switch (type) {
			case AIRequestType.analysis:
				response = await openaiAnalysis({ ...reqData, logger })
				logger.debug({ analysisResponse: response })
				break
			case AIRequestType.scoring:
				response = await openaiScoring({ ...reqData, logger })
				logger.debug({ scoringResponse: response })
				break
			default:
				return logger.fatalError(ErrorCodes.openai_not_implemented, `Request type ${type} not implemented.`)
		}

		return new Response(
			JSON.stringify(response),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})


