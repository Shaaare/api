import { Database } from '../database/types/database.types.ts'

/** Tables */
export type KycRecord = Database['public']['Tables']['kyc']['Row']
export type PostRecord = Database['public']['Tables']['post']['Row']
export type UserRecord = Database['public']['Tables']['user']['Row']

/** Enums */
export type TxStatus = Database['public']['Enums']['tx_status']
export type TxType = Database['public']['Enums']['tx_type']