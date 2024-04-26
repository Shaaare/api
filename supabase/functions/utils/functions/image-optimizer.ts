import * as base64 from 'https://deno.land/std@0.207.0/encoding/base64.ts'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { ErrorCodes } from '../error/codes.error.ts'
import { Logger } from '../error/logger.ts'
import { getSignedUrl } from './getSignedUrl.ts'

const IMAGE_RESIZING = (Deno.env.get('IMAGE_RESIZING') || 'false').toLowerCase() === 'true'
const IMAGE_RESIZING_MAX_HEIGHT = parseInt(Deno.env.get('IMAGE_RESIZING_MAX_HEIGHT') || '1496')
const IMAGE_OPTIMIZATION = (Deno.env.get('IMAGE_OPTIMIZATION') || 'false').toLowerCase() === 'true'

export const BASE64_EXTENSION = '-base64.txt'
export const UINT8_EXTENSION = '-uint8.txt'

export class ImageOptimizer {
	private path: string
	private pathNoExt: string
	private logger: Logger
	private supabase: SupabaseClient

	constructor({
		path,
		supabase,
		logger,
	}: { path: string, supabase: SupabaseClient, logger: Logger }) {
		this.path = path
		this.pathNoExt = path.replace(/\.[^.]+$/, '')
		this.supabase = supabase
		this.logger = logger
	}

	static getBase64Url (url: string): string {
		return url.replace(/\.[^.]+$/, BASE64_EXTENSION)
	}

	static getUint8Url (url: string): string {
		return url.replace(/\.[^.]+$/, UINT8_EXTENSION)
	}

	static async fetchBase64FromTxt (url: string): Promise<string | null> {
		/** Base64 URL */
		const base64Url = ImageOptimizer.getBase64Url(url)

		/** Fetch file */
		const response = await fetch(base64Url)
		if (response.status !== 200) return null

		/** Format data */
		return await response.text()
	}

	static async fetchUint8ArrayFromTxt (url: string): Promise<Uint8Array> {
		/** Uint8Array URL */
		const imageBytesUrl = ImageOptimizer.getUint8Url(url)

		/** Fetch file */
		const response = await fetch(imageBytesUrl)
		if (response.status !== 200) throw new Error(`Cannot fetch image from storage with error ${response.status}: ${response.statusText}`)

		/** Format data */
		const string = await response.text()
		const uint8ArrayFromString = JSON.parse(`[${string}]`) as number[]
		return new Uint8Array(uint8ArrayFromString)
	}

	private async getBlob (): Promise<Blob | null> {
		const height = IMAGE_RESIZING ? IMAGE_RESIZING_MAX_HEIGHT : undefined
		const signedUrl = await getSignedUrl({
			path: this.path,
			height,
			supabase: this.supabase,
			logger: this.logger,
		})
		if (!signedUrl) throw new Error(`No signedUrl from ${this.path}`)
		const response = await fetch(signedUrl)
		if (!response || response.status !== 200) this.logger.error(ErrorCodes.internal_server_error, 'Cannot fetch image from storage.')
		return response.blob()
	}

	private saveStringToFile (string: string, path: string) {
		const myBlob = new Blob([string], { type: 'text/plain' })
		const myFile = new File([myBlob], path, { type: 'text/plain' })
		return this.supabase.storage.from('global').upload(path, myFile)
	}

	private async base64Process (blob: Blob): Promise<string | null> {
		try {
			const arrayBuffer = await blob.arrayBuffer()
			const base64String = base64.encodeBase64(arrayBuffer)

			if (IMAGE_OPTIMIZATION) {
				/** Save base64 in txt file */
				const base64Path = this.pathNoExt + BASE64_EXTENSION
				const response = await this.saveStringToFile(base64String, base64Path)
				if (response && response.error) {
					this.logger.error(ErrorCodes.internal_server_error, response.error)
				}
			}

			return base64String
		} catch (e) {
			this.logger.error(ErrorCodes.internal_server_error, e)
			return null
		}
	}

	private async uint8ArrayProcess (blob: Blob): Promise<Uint8Array | null> {
		const uint8Array: Uint8Array | null = null

		if (IMAGE_OPTIMIZATION) {
			const arrayBuffer = await blob.arrayBuffer()
			const uint8Array = new Uint8Array(arrayBuffer)

			const uint8string = Array.from(uint8Array).toString()
			const uint8Path = this.pathNoExt + UINT8_EXTENSION
			const response = await this.saveStringToFile(uint8string, uint8Path)
			if (response && response.error) {
				this.logger.error(ErrorCodes.internal_server_error, response.error)
			}
		}

		return uint8Array
	}

	/** @dev If NOT OPTIMIZATION, use this for get uint8Array */
	public async fetchUint8Array (): Promise<Uint8Array | null> {
		try {
			const blob = await this.getBlob()
			if (blob) {
				const arrayBuffer = await blob.arrayBuffer()
				return new Uint8Array(arrayBuffer)
			}
			return null
		} catch (e) {
			this.logger.error(ErrorCodes.internal_server_error, e)
			return null
		}
	}

	/** @dev If NOT OPTIMIZATION, use this for get base64 string */
	public async fetchBase64 (): Promise<string | null> {
		try {
			const blob = await this.getBlob()
			if (blob) {
				/** Generate base64 */
				const arrayBuffer = await blob.arrayBuffer()
				return base64.encodeBase64(arrayBuffer)
			}
			return null
		} catch (e) {
			this.logger.error(ErrorCodes.internal_server_error, e)
			return null
		}
	}

	/** @dev return base64 string */
	public async startOptimization (): Promise<string | null> {
		const blob = await this.getBlob()
		if (blob) {
			this.logger.debug(`File loaded from path: ${this.path}`)
			this.logger.debug({ IMAGE_OPTIMIZATION })

			try {
				/** Base64 && Uint8Array */
				const promises: Promise<string | Uint8Array | null>[] = [
					this.base64Process(blob),
					this.uint8ArrayProcess(blob),
				]

				/** Execute all promises */
				const response = await Promise.all(promises)

				/** Return Base64 */
				let base64: string | null = null
				if (typeof response[0] === 'string') base64 = response[0]
				else if (typeof response[1] === 'string') base64 = response[1]
				return base64
			} catch (e) {
				this.logger.error(ErrorCodes.internal_server_error, e)
				return null
			}
		}
		return null
	}
}
