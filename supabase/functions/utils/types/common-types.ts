import { Database, Json } from '../database/types/database.types.ts'

/** Tables */
export type DisposableEmailDomainInsert = Database['public']['Tables']['disposable_email_domain']['Insert']
export type KycRecord = Database['public']['Tables']['kyc']['Row']
export type PostRecord = Database['public']['Tables']['post']['Row']
export type PromptRecord = Database['public']['Tables']['prompt']['Row']
export type RelayerRecord = Database['public']['Tables']['relayer']['Row']
export type RpcRecord = Database['public']['Tables']['rpc']['Row']
export type RpcInsert = Database['public']['Tables']['rpc']['Insert']
export type RpcUpdate = Database['public']['Tables']['rpc']['Update']
export type SmartContractAbiRecord = Database['public']['Tables']['smart_contract_abi']['Row']
export type TokenRecord = Database['public']['Tables']['token']['Row']
export type TransactionRecord = Database['public']['Tables']['transaction']['Row']
export type TransactionInsert = Database['public']['Tables']['transaction']['Insert']
export type TransactionUpdate = Database['public']['Tables']['transaction']['Update']
export type UserRecord = Database['public']['Tables']['user']['Row']
export type UserUpdate = Database['public']['Tables']['user']['Update']
export type VectorInsert = Database['public']['Tables']['media_vector']['Insert']
export type VectorRecord = Database['public']['Tables']['media_vector']['Row']
export type WalletRecord = Database['public']['Tables']['wallet']['Row']

/** Enums */
export enum DeletionReason {
  user_inactive = 'user inactive',
  user_request = 'user request',
  kyc_is_duplicate = 'kyc is duplicate',
}
export type KycStatus = Database['public']['Enums']['kyc_status']
export type ProfilePicModeration = Database['public']['Enums']['media_moderation']
export type TxStatus = Database['public']['Enums']['tx_status']
export type TxType = Database['public']['Enums']['tx_type']
export enum VectorType {
  profile_pic = 'profile_pic',
  profile_pic_original = 'profile_pic_original',
}

/** Fields */
export type LastProfilePicData = {
	profile_pic: string
  profile_pic_score: number
  profile_pic_moderation: ProfilePicModeration
  profile_pic_updated_at: string
  scoring_reason: string
  analysis_response: Json | null
  scoring_response: Json | null
  has_user_approval: boolean
}
