import * as base64 from 'https://deno.land/std@0.223.0/encoding/base64.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { createVectors } from '../utils/functions/create-vector.ts'

interface CreateVectorsRequest {
	url: string
  table: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `create-vectors-from-url` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		let data: number[][] = []
		const { url, table } = await req.json() as CreateVectorsRequest

		const path = retrieveMediaPath(url, table)
		logger.debug({ path })

		let base64String: string | null = null
		const response = await fetch(url)
		if (!response || response.status !== 200) {
			return logger.fatalError(ErrorCodes.internal_server_error, 'Cannot fetch image from storage.')
		} else {
			const blob = await response.blob()
			if (blob) {
				/** Generate base64 */
				const arrayBuffer = await blob.arrayBuffer()
				base64String = base64.encodeBase64(arrayBuffer)
			}
		}
		if (!base64String) {
			return logger.fatalError(ErrorCodes.file_load_failed, 'Base64 generation has failed.')
		} else {
			logger.debug(`Base64 height: ${base64String.length}.`)
			data = await createVectors(base64String, logger)
		}

		return new Response(
			JSON.stringify(data),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e.message)
	}
})

