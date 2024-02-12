import { PostgrestError } from 'npm:@supabase/supabase-js@2.39.2'
import { ErrorCodes, HttpErrorCodes } from './codes.error.ts'

export class Logger {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static log(value: any, debug?: boolean) {
		if (debug === true || debug === undefined)
			console.log('[LOG]', value)
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static info(value: any, debug?: boolean) {
		if (debug === true || debug === undefined)
			console.log('[INFO]', value)
	}
	
	static warn(code: ErrorCodes, error: string | Error, debug?: boolean) {
		if (debug === true || debug === undefined)
			console.log(`[WARN] ${code}`, error)
	}

	static fatalWarn(code: ErrorCodes, error: string | Error, debug?: boolean): Response {
		if (debug === true || debug === undefined)
			console.log(`[WARN] ${code}`, error)

		return new Response(
			JSON.stringify(''),
			{ headers: { 'Content-Type': 'application/json' }, status: HttpErrorCodes[code] || 500 },
		)
	}

	static error(code: ErrorCodes, error: string | Error | PostgrestError, debug?: boolean) {
		if (debug === true || debug === undefined) 
			console.error(`[ERROR] ${code}`, error)	
	}

	static fatalError(code: ErrorCodes, error: string | Error | PostgrestError, debug?: boolean): Response {
		if (debug === true || debug === undefined)
			console.error(`[ERROR] ${code}`, error)

		return new Response(
			JSON.stringify(''),
			{ headers: { 'Content-Type': 'application/json' }, status: HttpErrorCodes[code] || 500 },
		)
	}
}