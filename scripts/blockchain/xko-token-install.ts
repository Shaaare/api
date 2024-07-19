import { config } from 'dotenv'
import { readFileSync } from 'fs'
import { JsonRpcProvider } from 'ethers'
import { createClient } from '@supabase/supabase-js'
import { Database } from '../../supabase/functions/utils/database/types/database.types'
import { addAbi } from '../../supabase/functions/utils/blockchain/functions/add-abi'

/** XKOArtifact */
const XKOArtifactUrl = 'supabase/functions/utils/blockchain/artifacts/XKOPolygon.sol/XKOPolygon.json'
const fileString = readFileSync(XKOArtifactUrl, 'utf8')
const XKOArtifact = JSON.parse(fileString)

const { parsed, error } = config({ path: 'supabase/functions/.env' })

if (error) throw new Error(error.message)
if (!parsed) throw new Error('No .env file found')

const SUPABASE_URL = parsed.API_URL || null
const SUPABASE_SERVICE_ROLE_KEY = parsed.SUPABASE_SERVICE_ROLE_KEY || null
const BLOCKCHAIN_MATIC_PROVIDER_URI = parsed.BLOCKCHAIN_MATIC_PROVIDER_URI || null
const BLOCKCHAIN_CONTRACT_ADDRESS = parsed.BLOCKCHAIN_CONTRACT_ADDRESS || null

const main = async () => {
	if (!SUPABASE_URL) throw new Error('SUPABASE_URL is not defined.')
	if (!SUPABASE_SERVICE_ROLE_KEY) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not defined.')
	if (!BLOCKCHAIN_CONTRACT_ADDRESS) throw new Error('BLOCKCHAIN_CONTRACT_ADDRESS is not defined.')
	if (!BLOCKCHAIN_MATIC_PROVIDER_URI) throw new Error('BLOCKCHAIN_MATIC_PROVIDER_URI is not defined.')

	/** check if BLOCKCHAIN_CONTRACT_ADDRESS exist in token table in database and throw if already exist */
	const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
	const { data: tokens, error: tokensError } = await supabase
		.from('token')
		.select('id')
		.eq('contract_address', BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase())
	if (tokensError) throw new Error(tokensError.message)
	if (tokens && tokens.length > 0) throw new Error('Token already exist in database')

	/** chainId */
	const provider = new JsonRpcProvider(BLOCKCHAIN_MATIC_PROVIDER_URI)
	const network = await provider.getNetwork()
	const chainId = parseInt(network.chainId.toString())

	/** rpc */
	const { data: rpcs, error: rpcsError } = await supabase
		.from('rpc')
		.select('id')
		.eq('chain_id', chainId)
	if (rpcsError) throw new Error(rpcsError.message)
	if (!rpcs || rpcs.length === 0) throw new Error(`RPC not found in database for chainId ${chainId}.`)
	const rpc = rpcs[0]

	/** add abi */
	const abi = await addAbi({ abi: JSON.stringify(XKOArtifact.abi), contractAddress: BLOCKCHAIN_CONTRACT_ADDRESS, supabase })
	if (!abi) throw new Error('Abi not found.')

	/** create token */
	// TODO: ajouter dans la table token les champs name et symbol
	const { data: token, error: tokenError } = await supabase
		.from('token')
		.insert({
			contract_address: BLOCKCHAIN_CONTRACT_ADDRESS.toLowerCase(),
			rpc: rpc.id,
			abi: abi.id,
			enabled: true,
			meta_transaction: true,
		})
		.select()
	if (tokenError) throw new Error(tokenError.message)
	if (!token || token.length === 0) throw new Error('🔴 Insert has failed.')
	if (token.length > 0) {
		console.log(`🟢 Token ${token[0].id} created for contract address: ${BLOCKCHAIN_CONTRACT_ADDRESS}`)
	}
}

main()
	.then()
	.catch((e) => {
		console.error(`🔴`, e)
	})