import { PostgrestError } from 'npm:@supabase/supabase-js@2.48.1'
import { customAlphabet } from 'npm:nanoid@5.0.7'
import { ErrorCodes, HttpErrorCodes } from './codes.error.ts'
import { corsHeaders } from '../../_shared/cors.ts'

const LOG_LEVEL = Deno.env.get('DEBUG') || 'debug'

type LogLabel = 'debug' | 'info' | 'warn' | 'error'

enum LogLevel {
	'debug' = 0,
	'info' = 1,
	'warn' = 2,
	'error' = 3,
}

export class Logger {
	private id: string | undefined
	private start: number

	constructor() {
		this.start = Date.now()
		this.initId()
	}

	private initId () {
		const nanoid = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz-', 6)
		if (nanoid) this.id = `IID-${nanoid()}`
	}

	private getLogLevel = (logLevel: string): number => {
		let level: LogLabel = 'debug'

		if (logLevel.toLowerCase() === 'info') level = 'info'
		if (logLevel.toLowerCase() === 'warn') level = 'warn'
		if (logLevel.toLowerCase() === 'error') level = 'error'

		return LogLevel[level]
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	public debug(value: any) {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel == LogLevel.debug) {

			/** Tags */
			let tags = '[DEBUG]'
			if (this.id) tags = `${tags} [${this.id}]`

			/** Time */
			tags = `${tags} (time: ${Date.now() - this.start}ms)`

			console.log(`⚪ ${tags}`, value)
		}
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	public info(value: any) {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.info) {

			/** Tags */
			let tags = '[INFO]'
			if (this.id) tags = `${tags} [${this.id}]`

			/** Time */
			tags = `${tags} (time: ${Date.now() - this.start}ms)`

			console.log(`🔵 ${tags}`, value)
		}
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	public success(value: any) {
		/** Tags */
		let tags = '[SUCCESS]'
		if (this.id) tags = `${tags} [${this.id}]`

		/** Time */
		tags = `${tags} (time: ${Date.now() - this.start}ms)`

		console.log(`🟢 ${tags}`, value)
	}

	public warn(code: ErrorCodes, error?: string | Error | PostgrestError) {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.warn) {

			/** Tags */
			let tags = '[WARNING]'
			if (this.id) tags = `${tags} [${this.id}]`

			/** Time */
			tags = `${tags} (time: ${Date.now() - this.start}ms)`

			if (error) console.log(`⚠️ ${tags} [${code}]`, error)
			else console.log(`⚠️ ${tags} [${code}]`)
		}
	}

	public fatalWarn(code: ErrorCodes, error?: string | Error | PostgrestError): Response {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.warn) {

			/** Tags */
			let tags = '[WARNING]'
			if (this.id) tags = `${tags} [${this.id}]`

			/** Time */
			tags = `${tags} (time: ${Date.now() - this.start}ms)`

			if (error) console.log(`⚠️ ${tags} [${code}]`, error)
			else console.log(`⚠️ ${tags} [${code}]`)
		}

		return new Response(
			JSON.stringify(''),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: HttpErrorCodes[code] || 500 },
		)
	}

	public error(code: ErrorCodes, error?: string | Error | PostgrestError) {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.error) {

			/** Tags */
			let tags = '[ERROR]'
			if (this.id) tags = `${tags} [${this.id}]`

			/** Time */
			tags = `${tags} (time: ${Date.now() - this.start}ms)`

			console.error(`🔴 ${tags} [${code}]`, error)
		}
	}

	public fatalError(code: ErrorCodes, error?: string | Error | PostgrestError): Response {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.error) {

			/** Tags */
			let tags = '[ERROR]'
			if (this.id) tags = `${tags} [${this.id}]`

			/** Time */
			tags = `${tags} (time: ${Date.now() - this.start}ms)`

			console.error(`🔴 ${tags} [${code}]`, error)
		}

		const data: { code: ErrorCodes, message?: string } = { code }
		// if (typeof error === 'string') data.message = error
		// else if (error?.message && typeof error.message === 'string') data.message = error.message
		return new Response(
			JSON.stringify({ error: data }),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
		)
	}
}