import { Wallet } from 'npm:ethers@6.12.1'
import { RelayerRecord, RpcRecord } from '../../types/common-types.ts'
import { initFallbackProvider } from '../functions/init-fallback-provider.ts'
import { decrypt } from '../../functions/aes-256.ts'
import { getProviders } from '../functions/get-providers.ts'

const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits

type RelayerParams = {
  relayer: RelayerRecord
  rpc: RpcRecord
}

export const initRelayerWallet = ({ relayer, rpc }: RelayerParams) => {
	if (!relayer || !relayer.pk) throw new Error('Missing relayer private key.')
	if (!rpc || !rpc.url) throw new Error('Missing rpc.')

	const providers = getProviders(rpc)
	const fallbackProvider = initFallbackProvider({ providers, chainId: rpc.chain_id })
	const privateKey = decrypt({ data: relayer.pk, AES_AAD, AES_KEY })
	return new Wallet(privateKey, fallbackProvider)
}
