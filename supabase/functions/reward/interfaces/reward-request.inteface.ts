import { KycRecord, PostRecord, UserRecord } from '../../utils/types/common-types.ts'

export interface IRewardRequest {
	type: 'UPDATE'
	table: 'post' | 'user' | 'kyc'
	record: PostRecord | UserRecord | KycRecord
	schema: 'public'
	old_record: null | PostRecord | UserRecord | KycRecord
}
