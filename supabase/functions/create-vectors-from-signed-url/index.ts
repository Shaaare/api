import * as base64 from 'https://deno.land/std@0.223.0/encoding/base64.ts'
import { TransformOptions } from 'npm:@supabase/storage-js@2.7.1'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { retrieveMediaPath } from '../utils/functions/retrieve-media-path.ts'
import { createVectors } from '../utils/functions/create-vector.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

const IMAGE_RESIZING_MAX_HEIGHT = parseInt(Deno.env.get('IMAGE_RESIZING_MAX_HEIGHT') || '1496')
const STORAGE_SIGNED_URL_DURATION = parseInt(Deno.env.get('STORAGE_SIGNER_URL_DURATION') || '180')


interface CreateVectorsRequest {
	url: string
  table: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `create-vectors-from-signed-url` EF')

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalError(ErrorCodes.unauthorized, `Bad token: ${req.headers.get('Authorization')}`)

		let data: number[][] = []
		const { url, table } = await req.json() as CreateVectorsRequest
		const path = retrieveMediaPath(url, table)

		/** Resize option */
		const height = IMAGE_RESIZING_MAX_HEIGHT ? IMAGE_RESIZING_MAX_HEIGHT : undefined
		let transform: TransformOptions | undefined
		if (height) transform = { height }

		/** Get signed URL */
		const { data: fileData, error } = await supabaseService
			.storage
			.from('global')
			.createSignedUrl(path, STORAGE_SIGNED_URL_DURATION, {
				transform,
			})

		if (error) return logger.fatalError(ErrorCodes.storage_error, error)
		if (fileData) {
			const { signedUrl } = fileData
			if (signedUrl) {
				const response = await fetch(signedUrl)
				if (!response || response.status !== 200) {
					return logger.fatalError(ErrorCodes.internal_server_error, 'Cannot fetch image from storage.')
				} else {
					const blob = await response.blob()
					if (blob) {
						/** Generate base64 */
						const arrayBuffer = await blob.arrayBuffer()
						const base64String = base64.encodeBase64(arrayBuffer)
						logger.debug(`Base64 height: ${base64String.length}.`)
						data = await createVectors(base64String, logger)
					} else {
						return logger.fatalError(ErrorCodes.file_load_failed, 'Base64 generation has failed.')
					}
				}
			}
		}

		return new Response(
			JSON.stringify(data),
			{ headers: { 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e.message)
	}
})
