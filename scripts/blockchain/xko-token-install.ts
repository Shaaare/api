import { config } from 'dotenv'
import { readFileSync } from 'fs'
import { Contract, JsonRpcProvider, Wallet } from 'ethers'
import { createClient } from '@supabase/supabase-js'
import { Database } from '../../supabase/functions/utils/database/types/database.types'
import { addAbi } from './add-abi'
import { encrypt } from '../../supabase/functions/utils/functions/aes-256'
import { RelayerRecord } from '../../supabase/functions/utils/types/common-types'

/** XKOArtifact */
const XKOArtifactUrl = 'supabase/functions/utils/blockchain/artifacts/XKOPolygon.sol/XKOPolygon.json'
const fileString = readFileSync(XKOArtifactUrl, 'utf8')
const XKOArtifact = JSON.parse(fileString)

const { parsed, error } = config({ path: 'supabase/functions/.env' })

if (error) throw new Error(error.message)
if (!parsed) throw new Error('No .env file found')

const AES_AAD = parsed.AES_AAD || null
const AES_KEY = parsed.AES_KEY || null
const BLOCKCHAIN_MATIC_PROVIDER_URI = parsed.BLOCKCHAIN_MATIC_PROVIDER_URI || null
const BLOCKCHAIN_CONTRACT_ADDRESS = parsed.BLOCKCHAIN_CONTRACT_ADDRESS || null
const BLOCKCHAIN_RELAYER_PRIVATE_KEY = parsed.BLOCKCHAIN_RELAYER_PRIVATE_KEY || null
const BLOCKCHAIN_BALANCE_NATIVE_WARNING = parsed.BLOCKCHAIN_BALANCE_NATIVE_WARNING ? parseFloat(parsed.BLOCKCHAIN_BALANCE_NATIVE_WARNING) : null
const BLOCKCHAIN_BALANCE_TOKEN_WARNING = parsed.BLOCKCHAIN_BALANCE_TOKEN_WARNING ? parseFloat(parsed.BLOCKCHAIN_BALANCE_TOKEN_WARNING) : null
const SUPABASE_URL = parsed.API_URL || null
const SUPABASE_SERVICE_ROLE_KEY = parsed.SUPABASE_SERVICE_ROLE_KEY || null

const main = async () => {
	if (!SUPABASE_URL) throw new Error('SUPABASE_URL is not defined.')
	if (!SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not defined.')
	if (!BLOCKCHAIN_CONTRACT_ADDRESS) throw new Error('BLOCKCHAIN_CONTRACT_ADDRESS is not defined.')
	if (!BLOCKCHAIN_MATIC_PROVIDER_URI) throw new Error('BLOCKCHAIN_MATIC_PROVIDER_URI is not defined.')
	if (!BLOCKCHAIN_RELAYER_PRIVATE_KEY) throw new Error('BLOCKCHAIN_RELAYER_PRIVATE_KEY is not defined.')
	if (!BLOCKCHAIN_BALANCE_NATIVE_WARNING) throw new Error('BLOCKCHAIN_BALANCE_NATIVE_WARNING is not defined.')
	if (!BLOCKCHAIN_BALANCE_TOKEN_WARNING) throw new Error('BLOCKCHAIN_BALANCE_TOKEN_WARNING is not defined.')
	if (!AES_AAD) throw new Error('AES_AAD is not defined.')
	if (!AES_KEY) throw new Error('AES_KEY is not defined.')

	/** Supabase service role client */
	const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

	/** ChainId */
	const provider = new JsonRpcProvider(BLOCKCHAIN_MATIC_PROVIDER_URI)
	const network = await provider.getNetwork()
	const chainId = parseInt(network.chainId.toString())

	/** RPC */
	const { data: rpcs, error: rpcsError } = await supabase
		.from('rpc')
		.select('id')
		.eq('chain_id', chainId)
	if (rpcsError) throw new Error(rpcsError.message)
	if (!rpcs || rpcs.length === 0) throw new Error(`RPC not found in database for chainId ${chainId}.`)
	const rpc = rpcs[0]

	/** Check if BLOCKCHAIN_CONTRACT_ADDRESS exist in token table in database and throw if already exist */
	if (rpc) {
		const { data: tokens, error: tokensError } = await supabase
			.from('token')
			.select('id')
			.eq('contract_address', BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase())
			.eq('rpc', rpc.id)
		if (tokensError) throw new Error(tokensError.message)
		if (tokens && tokens.length > 0) throw new Error('Token already exist in database')
	}

	/** Add abi */
	const abi = await addAbi({ abi: JSON.stringify(XKOArtifact.abi), contractAddress: BLOCKCHAIN_CONTRACT_ADDRESS, supabase })
	if (!abi) throw new Error('Abi not found.')

	/** Check if relayer already exist */
	const relayerWallet = new Wallet(BLOCKCHAIN_RELAYER_PRIVATE_KEY)
	const relayerAddress = relayerWallet.address
	let relayer: RelayerRecord | null = null
	const { data: relayersExist, error: relayersExistError } = await supabase
		.from('relayer')
		.select('*')
		.eq('address', relayerAddress.toLowerCase())
	if (relayersExistError) throw new Error(relayersExistError.message)
	if (relayersExist && relayersExist.length > 0) {
		relayer = relayersExist[0]
		console.log(`🟢 Relayer ${relayerAddress} already exist with id: ${relayer.id}`)
	}

	/** Add relayer */
	if (!relayer) {
		const privateKeyEncrypted = encrypt({ data: BLOCKCHAIN_RELAYER_PRIVATE_KEY, AES_AAD, AES_KEY })
		const { data: relayers, error: relayersError } = await supabase
			.from('relayer')
			.insert({
				address: relayerAddress.toLowerCase(),
				pk: privateKeyEncrypted,
				name: 'XKO Relayer',
			})
			.select()
		if (relayersError) throw new Error(relayersError.message)
		if (!relayers || relayers.length === 0) throw new Error('Relayer not found.')
		if (relayers.length > 0) {
			console.log(`🟢 Relayer (id: ${relayers[0].id}) added with address: ${relayerAddress}`)
		}
		relayer = relayers[0]
	}

	/** XKO smart contract info */
	const xkoContract = new Contract(BLOCKCHAIN_CONTRACT_ADDRESS, JSON.stringify(abi.abi), provider)
	const xkoSymbol = await xkoContract.symbol()
	const xkoName = await xkoContract.name()
	const xkoDecimals = parseInt((await xkoContract.decimals() as bigint).toString())

	/** Create token */
	const { data: token, error: tokenError } = await supabase
		.from('token')
		.insert({
			contract_address: BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase(),
			decimal_places: xkoDecimals,
			name: xkoName,
			symbol: xkoSymbol,
			is_enabled: true,
			is_meta_transaction: true,
			relayer: relayer.id,
			rpc: rpc.id,
			abi: abi.id,
			relayer_native_balance_alert: BLOCKCHAIN_BALANCE_NATIVE_WARNING,
			relayer_token_balance_alert: BLOCKCHAIN_BALANCE_TOKEN_WARNING,
		})
		.select()
	if (tokenError) throw new Error(tokenError.message)
	if (!token || token.length === 0) throw new Error('🔴 Insert has failed.')
	if (token.length > 0) {
		console.log(`🟢 Token (id: ${token[0].id}) added with address: ${BLOCKCHAIN_CONTRACT_ADDRESS}`)
	}
}

main()
	.then()
	.catch((e) => {
		console.error(`🔴`, e)
	})