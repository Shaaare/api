import { SupabaseClient } from '@supabase/supabase-js'
import { isAddress } from 'ethers'
import { createHash } from 'node:crypto'
import { Database } from '../../supabase/functions/utils/database/types/database.types'
import { SmartContractAbiRecord } from '../../supabase/functions/utils/types/common-types'

const generateAbiFingerprint = (abi: string) => createHash('sha256').update(abi).digest('hex')

type AddAbiParams = {
  abi: string
  contractAddress: string
  supabase: SupabaseClient<Database>
}

export const addAbi = async ({ abi, contractAddress, supabase }: AddAbiParams) => {
	let abiRecord: SmartContractAbiRecord | null = null
	const isValidAddress = isAddress(contractAddress)
	if (!isValidAddress) throw new Error('Invalid contract address.')

	const isValidAbi = abi && abi.length > 0
	if (!isValidAbi) throw new Error('Invalid abi.')

	const fingerprint = generateAbiFingerprint(abi)
	const { data: abiList, error: abiListError } = await supabase
		.from('smart_contract_abi')
		.select('*')
		.eq('fingerprint', fingerprint)
	if (abiListError) throw new Error(abiListError.message)


	/** Abi already exist */
	if (abiList && abiList.length > 0) {
		abiRecord = abiList[0]
	}

	/** Add new abi */
	else {
		const { data, error } = await supabase
			.from('smart_contract_abi')
			.insert([
				{
					fingerprint,
					abi,
				},
			])
			.select()

		if (error) throw new Error(error.message)
		if (!data || data.length === 0) throw new Error('🔴 No data returned.')
		if (data.length > 0) {
			for (const abi of data) {
				console.log(`🟢 ABI (id: ${abi.id}) added for contract address: ${contractAddress}`)
			}
			abiRecord = data[0]
		}
	}

	return abiRecord
}