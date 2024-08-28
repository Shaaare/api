import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { createHash } from 'node:crypto'
import { Database } from '../../database/types/database.types.ts'
import { SmartContractAbiRecord } from '../../types/common-types.ts'

const generateAbiFingerprint = (abi: string) => createHash('sha256').update(abi).digest('hex')

type AddAbiParams = {
  abi: string
  supabase: SupabaseClient<Database>
}

export const addAbi = async ({ abi, supabase }: AddAbiParams) => {
	let abiRecord: SmartContractAbiRecord | null = null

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

	/** Add if new abi */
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
			abiRecord = data[0]
			console.log(`🟢 ABI added with id: ${abiRecord.id}`)
		}
	}

	return abiRecord
}