import { ErrorCodes } from './codes.error.ts'

export class Logger {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static log(value: any) {
		console.log('[LOG]', value)
	}

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	static info(value: any) {
		console.log('[INFO]', value)
	}
	
	static warn(code: ErrorCodes, error: string | Error) {
		console.log(`[WARN] ${code}`, error)
	}

	static fatalWarn(code: ErrorCodes, error: string | Error) {
		console.log(`[WARN] ${code}`, error)
		Deno.exit()
	}

	static error(code: ErrorCodes, error: string | Error) {
		console.error(`[ERROR] ${code}`, error)	
	}

	static fatalError(code: ErrorCodes, error: string | Error) {
		console.error(`[ERROR] ${code}`, error)
		Deno.exit()
	}
}