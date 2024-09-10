import { PromptRecord, RelayerRecord, RpcRecord, SmartContractAbiRecord, TokenRecord, TxType } from '../../utils/types/common-types.ts'

export interface IPrepareRewardResponse {
	rewardType: TxType | undefined
	post_id?: number
	user_id: number
	prompt: PromptRecord | null
	token: TokenRecord | null
	rpc: RpcRecord | null
	abi: SmartContractAbiRecord | null
	relayer: RelayerRecord | null
	amount: number | null | undefined
	to: string | undefined
}