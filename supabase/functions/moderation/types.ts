import { Database } from '../utils/database/types/database.types.ts'
export type PostRecord = Database['public']['Tables']['post']['Row']
export type UserRecord = Database['public']['Tables']['user']['Row']