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

const getLogLevel = (logLevel: string): number => {
	let level: LogLabel = 'debug'

	if (logLevel.toLowerCase() === 'info') level = 'info'
	if (logLevel.toLowerCase() === 'warn') level = 'warn'
	if (logLevel.toLowerCase() === 'error') level = 'error'

	return LogLevel[level]
}

export class Logger {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static debug(value: any) {
		const logLevel = getLogLevel(LOG_LEVEL)
		if (logLevel == LogLevel.debug) console.log('⚪ [DEBUG]', value)
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static info(value: any) {
		const logLevel = getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.info) console.log('🔵 [INFO]', value)
	}
	
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static success(value: any) {
		console.log('🟢 [SUCCESS]', value)
	}

	static warn(code: ErrorCodes, error: string | Error) {
		const logLevel = getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.warn) console.log(`🟠 [WARNING] [${code}]`, error)
	}

	static fatalWarn(code: ErrorCodes, error: string | Error): Response {
		const logLevel = getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.warn) console.log(`🟠 [WARNING] [${code}]`, error)

		return new Response(
			JSON.stringify(''),
			{ headers: { 'Content-Type': 'application/json' }, status: HttpErrorCodes[code] || 500 },
		)
	}

	static error(code: ErrorCodes, error: string | Error | PostgrestError) {
		const logLevel = getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.error) console.error(`🔴 [ERROR] [${code}]`, error)	
	}

	static fatalError(code: ErrorCodes, error: string | Error | PostgrestError): Response {
		const logLevel = getLogLevel(LOG_LEVEL)
		if (logLevel <= LogLevel.error) console.error(`🔴 [ERROR] [${code}]`, error)

		return new Response(
			JSON.stringify(''),
			{ headers: { 'Content-Type': 'application/json' }, status: HttpErrorCodes[code] || 500 },
		)
	}
}