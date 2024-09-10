import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Database } from '../../database/types/database.types.ts'
import { RelayerRecord, RpcRecord, SmartContractAbiRecord, TokenRecord } from '../../types/common-types.ts'
import { Logger } from '../../error/logger.ts'
import { ErrorCodes } from '../../error/codes.error.ts'

type GetTokenParams = {
  id: number
  supabase: SupabaseClient<Database>
  logger: Logger
}

type ExtendedTokenType = {
  token: TokenRecord | null
  rpc: RpcRecord | null
  abi: SmartContractAbiRecord | null
  relayer: RelayerRecord | null
}

export const getTokenData = async ({ id, supabase, logger }: GetTokenParams): Promise<ExtendedTokenType> => {
	let token: TokenRecord | null = null
	let rpc: RpcRecord | null = null
	let abi: SmartContractAbiRecord | null = null
	let relayer: RelayerRecord | null = null
	const { data: tokens, error: tokensError } = await supabase
		.from('token')
		.select('*, rpc(*), smart_contract_abi(*), relayer(*)')
		.eq('id', id)
	if (tokensError) logger.error(ErrorCodes.token_not_found, tokensError.message)
	else if (!tokens || tokens.length === 0) logger.error(ErrorCodes.token_not_found, `Token ${id} not found.`)
	else if (tokens && tokens.length > 0) {
		token = tokens[0] as TokenRecord
		if (tokens[0].rpc && tokens[0].rpc.id) rpc = tokens[0].rpc as RpcRecord
		if (tokens[0].smart_contract_abi && tokens[0].smart_contract_abi.id) abi = tokens[0].smart_contract_abi as SmartContractAbiRecord
		if (tokens[0].relayer && tokens[0].relayer.id) relayer = tokens[0].relayer as RelayerRecord
	}
	return {
		token,
		rpc,
		abi,
		relayer,
	}
}

type GetTokenFromAddressParams = {
	address: string
	chainId: number
	supabase: SupabaseClient<Database>
	logger: Logger
}

export const getTokenDataFromAddress = async ({ address, chainId, supabase, logger }: GetTokenFromAddressParams): Promise<ExtendedTokenType> => {
	let token: TokenRecord | null = null
	let rpc: RpcRecord | null = null
	let abi: SmartContractAbiRecord | null = null
	let relayer: RelayerRecord | null = null
	const { data: tokens, error: tokensError } = await supabase
		.from('token')
		.select('*, rpc(*), smart_contract_abi(*), relayer(*)')
		.eq('contract_address', address)
		.eq('rpc.chain_id', chainId)
	if (tokensError) logger.error(ErrorCodes.token_not_found, tokensError.message)
	else if (!tokens || tokens.length === 0) logger.error(ErrorCodes.token_not_found, `Token ${address} on chain ${chainId} not found.`)
	else if (tokens && tokens.length > 0) {
		token = tokens[0] as TokenRecord
		if (tokens[0].rpc && tokens[0].rpc.id) rpc = tokens[0].rpc as RpcRecord
		if (tokens[0].smart_contract_abi && tokens[0].smart_contract_abi.id) abi = tokens[0].smart_contract_abi as SmartContractAbiRecord
		if (tokens[0].relayer && tokens[0].relayer.id) relayer = tokens[0].relayer as RelayerRecord
	}
	return {
		token,
		rpc,
		abi,
		relayer,
	}
}