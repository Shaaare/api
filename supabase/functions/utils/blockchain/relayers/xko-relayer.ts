import { Wallet } from 'npm:ethers@6.12.1'
import { initFallbackProvider } from '../functions/init-fallback-provider.ts'

const BLOCKCHAIN_RELAYER_PRIVATE_KEY = Deno.env.get('BLOCKCHAIN_RELAYER_PRIVATE_KEY') || ''

const provider = initFallbackProvider()
export const xkoRelayer = new Wallet(BLOCKCHAIN_RELAYER_PRIVATE_KEY, provider)
