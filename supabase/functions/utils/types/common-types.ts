import { Database } from '../database/types/database.types.ts'

/** Tables */
export type KycRecord = Database['public']['Tables']['kyc']['Row']
export type PostRecord = Database['public']['Tables']['post']['Row']
export type UserRecord = Database['public']['Tables']['user']['Row']
export type UserUpdate = Database['public']['Tables']['user']['Update']
export type VectorInsert = Database['public']['Tables']['media_vector']['Insert']

/** Enums */
export type TxStatus = Database['public']['Enums']['tx_status']
export type TxType = Database['public']['Enums']['tx_type']
export enum DeletionReason {
  user_inactive = 'user inactive',
  user_request = 'user request',
  kyc_is_duplicate = 'kyc is duplicate',
  
}
export type KycStatus = Database['public']['Enums']['kyc_status']