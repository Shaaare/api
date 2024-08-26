import 'https://esm.sh/@supabase/functions-js/src/edge-runtime.d.ts'
import { Wallet } from 'npm:ethers@6.12.1'
import { Logger } from '../utils/error/logger.ts'
import { verifyServiceRole } from '../utils/functions/is-service-role.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { encrypt } from '../utils/functions/aes-256.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'
import { RelayerRecord } from '../utils/types/common-types.ts'
import { corsHeaders } from '../_shared/cors.ts'

const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits

interface IRelayerAddRequest {
	name: string
  pk: string
  address: string
}

Deno.serve(async (req) => {
	const logger = new Logger()
	logger.debug('Start `relayer-add` EF')

	/** This is needed to invoke function from a browser. */
	if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

	try {
		const isServiceRole = await verifyServiceRole(req)
		if (!isServiceRole) return logger.fatalWarn(ErrorCodes.unauthorized, 'Unauthorized')

		const { name, pk, address } = await req.json() as IRelayerAddRequest
		if (!name) return logger.fatalWarn(ErrorCodes.bad_request, 'Name is required.')
		if (!pk) return logger.fatalWarn(ErrorCodes.bad_request, 'PK is required.')
		if (!address) return logger.fatalWarn(ErrorCodes.bad_request, 'Address is required.')

		const wallet = new Wallet(pk)
		if (wallet.address.toLowerCase() !== address.toLowerCase()) return logger.fatalWarn(ErrorCodes.bad_request, 'PK and address are not matching.')

		/** Encrypt sensitive data */
		const encryptedPk = encrypt({ data: pk, AES_KEY, AES_AAD })

		/** Add relayer in database */
		const { data, error } = await supabaseService
			.from('relayer')
			.insert([
				{
					name,
					pk: encryptedPk,
					address,
				},
			])
			.select()

		if (error) return logger.fatalError(ErrorCodes.db_insert_failed, error)
		if (!data || data.length === 0) return logger.fatalError(ErrorCodes.db_insert_failed, 'No data returned')

		const relayers: RelayerRecord[] = []
		if (data.length > 0) {
			for(const relayer of data) {
				relayers.push(relayer)
				logger.success(`New relayer added with id: ${relayer.id}`)
			}
		}

		return new Response(
			JSON.stringify(relayers),
			{ headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
		)
	} catch (e) {
		return logger.fatalError(ErrorCodes.internal_server_error, e)
	}
})
