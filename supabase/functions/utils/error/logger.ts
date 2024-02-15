import { PostgrestError } from 'npm:@supabase/supabase-js@2.39.2'
import { ErrorCodes, HttpErrorCodes } from './codes.error.ts'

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

	constructor({ id }: { id?: string }) {
		if (id) this.id = id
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
			let tags = '[DEBUG]'
			if (this.id) tags = `${tags} [${this.id}]`
			console.log(`⚪ ${tags}`, value)
		}
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	public info(value: any) {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.info) {
			let tags = '[INFO]'
			if (this.id) tags = `${tags} [${this.id}]`
			console.log(`🔵 ${tags}`, value)
		}
	}
	
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	public success(value: any) {
		let tags = '[SUCCESS]'
		if (this.id) tags = `${tags} [${this.id}]`
		console.log(`🟢 ${tags}`, value)
	}

	public warn(code: ErrorCodes, error: string | Error) {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.warn) {
			let tags = '[WARNING]'
			if (this.id) tags = `${tags} [${this.id}]`
			console.log(`🟠 ${tags} [${code}]`, error)
		}
	}

	public fatalWarn(code: ErrorCodes, error: string | Error): Response {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.warn) {
			let tags = '[WARNING]'
			if (this.id) tags = `${tags} [${this.id}]`
			console.log(`🟠 ${tags} [${code}]`, error)
		}

		return new Response(
			JSON.stringify(''),
			{ headers: { 'Content-Type': 'application/json' }, status: HttpErrorCodes[code] || 500 },
		)
	}

	public error(code: ErrorCodes, error: string | Error | PostgrestError) {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.error) {
			let tags = '[ERROR]'
			if (this.id) tags = `${tags} [${this.id}]`
			console.error(`🔴 ${tags} [${code}]`, error)
		}
	}

	public fatalError(code: ErrorCodes, error: string | Error | PostgrestError): Response {
		const logLevel = this.getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.error) {
			let tags = '[ERROR]'
			if (this.id) tags = `${tags} [${this.id}]`
			console.error(`🔴 ${tags} [${code}]`, error)
		}

		return new Response(
			JSON.stringify(''),
			{ headers: { 'Content-Type': 'application/json' }, status: HttpErrorCodes[code] || 500 },
		)
	}
}