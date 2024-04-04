import { JsonRpcProvider, Wallet } from 'npm:ethers@6.11.1'

const BLOCKCHAIN_MATIC_PROVIDER_URI = Deno.env.get('BLOCKCHAIN_MATIC_PROVIDER_URI') || ''
const BLOCKCHAIN_RELAYER_PRIVATE_KEY = Deno.env.get('BLOCKCHAIN_RELAYER_PRIVATE_KEY') || ''

const provider = new JsonRpcProvider(BLOCKCHAIN_MATIC_PROVIDER_URI)
export const xkoRelayer = new Wallet(BLOCKCHAIN_RELAYER_PRIVATE_KEY, provider)
