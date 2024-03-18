// import { Buffer } from 'https://deno.land/std@0.166.0/node/internal/buffer.mjs'
import * as base64 from 'https://deno.land/std@0.207.0/encoding/base64.ts'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { ErrorCodes } from '../error/codes.error.ts'
import { Logger } from '../error/logger.ts'
import { getSignedUrl } from './getSignedUrl.ts'

const IMAGE_RESIZE_HEIGHT_MAX = parseInt(Deno.env.get('IMAGE_RESIZE_HEIGHT_MAX') || '1496')
const IMAGE_OPTIMIZATION = (Deno.env.get('IMAGE_OPTIMIZATION') || 'false').toLowerCase() === 'true'

export class ImageOptimizer {
	private path: string
	private pathNoExt: string
	private logger: Logger
	private supabase: SupabaseClient

	constructor({
		path,
		supabase,
		logger
	}: { path: string, supabase: SupabaseClient, logger: Logger }) {
		this.path = path
		this.pathNoExt = path.replace(/\.[^.]+$/, '')
		this.supabase = supabase
		this.logger = logger
	}

	static getBase64Url (url: string): string {
		return url.replace(/\.[^.]+$/, '-base64.txt')
	}

	static getUint8Url (url: string): string {
		return url.replace(/\.[^.]+$/, '-uint8.txt')
	}

	static async fetchBase64StringFromTxt (url: string): Promise<string | null> {
		/** Base64 URL */
		const base64Url = ImageOptimizer.getBase64Url(url)

		/** Fetch file */
		const result = await fetch(base64Url)
		if (result.status !== 200) return null

		/** Format data */
		return await result.text()
	}

	static async fetchUint8ArrayFromTxt (url: string): Promise<Uint8Array> {
		/** Uint8Array URL */
		const imageBytesUrl = ImageOptimizer.getUint8Url(url)

		/** Fetch file */
		const result = await fetch(imageBytesUrl)
		if (result.status !== 200) throw new Error('Cannot fetch image from storage.')

		/** Format data */
		const string = await result.text()
		const uint8ArrayFromString = JSON.parse(`[${string}]`) as number[]
		return new Uint8Array(uint8ArrayFromString)
	}

	private async getFileBlob (): Promise<Blob | null> {
		const signedUrl = await getSignedUrl({
			path: this.path,
			height: IMAGE_RESIZE_HEIGHT_MAX,
			supabase: this.supabase
		})
		if (!signedUrl) throw new Error(`No signedUrl from ${this.path}`)
		const response = await fetch(signedUrl)		
		if (!response || response.status !== 200) this.logger.error(ErrorCodes.internal_server_error, 'Cannot fetch image from storage.')
		return response.blob()
	}

	private async saveStringToFile (string: string, path: string) {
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
				const base64Path = this.pathNoExt + '-base64.txt'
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
		const arrayBuffer = await blob.arrayBuffer()
		const uint8Array = new Uint8Array(arrayBuffer)

		if (IMAGE_OPTIMIZATION) {
			const uint8string = Array.from(uint8Array).toString()
			const uint8Path = this.pathNoExt + '-uint8.txt'
			const response = await this.saveStringToFile(uint8string, uint8Path)
			if (response && response.error) {
				this.logger.error(ErrorCodes.internal_server_error, response.error)
			}
		}

		return uint8Array
	}

	/** @dev If NOT OPTIMIZATION, use this for get uint8Array */
	public async fetchUint8Array (): Promise<Uint8Array | null> {
		const blob = await this.getFileBlob()
		if (blob) {
			this.logger.debug('🏁 UINT8 START image storage processing...')
			const uint8Array = await this.uint8ArrayProcess(blob)
			this.logger.debug('🏳️ UINT8 END image storage processing.')
			return uint8Array
		}
		return null
	}

	/** @dev If NOT OPTIMIZATION, use this for get base64 string */
	public async fetchBase64 (originalBlob?: Blob): Promise<string | null> {
		let blob: Blob | null | undefined = originalBlob
		if (!blob) blob = await this.getFileBlob()
		if (blob) {			
			/** Base64 */
			try {
				this.logger.debug('🏁 BASE64 START image storage processing...')
				const base64String = await this.base64Process(blob)
				this.logger.debug('🏳️ BASE64 END image storage processing.')
				return base64String
			} catch (e) {
				this.logger.error(ErrorCodes.internal_server_error, e)
				this.logger.debug('🏳️ BASE64 END image storage processing.')
				return null
			}
		}
		return null
	}

	/** @dev return base64 string */
	public async startOptimization (): Promise<string | null> {
		const blob = await this.getFileBlob()
		if (blob) {		
			if (IMAGE_OPTIMIZATION) {
				this.logger.debug('🏁 UINT8 START image storage processing...')
				this.uint8ArrayProcess(blob).then(() => {
					this.logger.debug('🏳️ UINT8 END image storage processing.')
				}).catch((e) => {
					this.logger.error(ErrorCodes.internal_server_error, e)
					this.logger.debug('🏳️ UINT8 END image storage processing.')
				})
			}

			/** Base64 */
			return await this.fetchBase64(blob)
		}
		return null
	}
}