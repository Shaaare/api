export enum ErrorCodes {
	auth_not_authenticated = 'auth/not-authenticated', /** Api request not authenticated */
	blockchain_tx_failed = 'blockchain/transaction-failed', /** Blockchain transaction: execution as faild */
	blockchain_hook_unauthorized = 'blockchain/hook-unauthorized', /** Blockchain hook: unauthorized */
	db_insert_failed = 'database/insert-failed', /** Database insert: execution as faild */
	db_update_failed = 'database/update-failed', /** Database update: execution as faild */
	db_delete_failed = 'database/delete-failed', /** Database delete: execution as faild */
	internal_server_error = 'internal/server-error', /** Api fail to execute */
	moderation_failed = 'moderation/failed', /** The media failed the moderation validation */
	parameter_invalid = 'parameter/invalid', /** Api request receive wrong data parameter */
	unauthorized = 'unauthorized', /** Api request unauthorized */
}