export enum ErrorCodes {
	abi_not_found = 'abi/not-found', /** ABI not found */
	auth_not_authenticated = 'auth/not-authenticated', /** Api request not authenticated */
	aws_lambda_error = 'aws/lambda-error',
	bad_request = 'bad-request', /** Api request bad */
	blockchain_balance_warning = 'blockchain/balance-warning', /** Blockchain balance: low */
	blockchain_failed = 'blockchain/failed', /** Blockchain request failed */
	blockchain_gas_station_failed = 'blockchain/gas-station-failed', /** Blockchain gas station failed */
	blockchain_initiate_failed = 'blockchain/initiate-failed', /** Blockchain initiate failed */
	blockchain_invalid_address = 'blockchain/invalid-address', /** Blockchain address: invalid */
	blockchain_invalid_amount = 'blockchain/invalid-amount', /** Blockchain transaction: invalid amount */
	blockchain_invalid_chain_id = 'blockchain/invalid-chain-id', /** Blockchain chain id: invalid */
	blockchain_invalid_nonce = 'blockchain/invalid-nonce', /** Blockchain transaction: invalid nonce */
	blockchain_invalid_rpc = 'blockchain/invalid-rpc', /** Blockchain RPC: invalid */
	blockchain_invalid_signature = 'blockchain/invalid-signature', /** Blockchain transaction: invalid signature */
	blockchain_request_failed = 'blockchain/request-failed', /** Blockchain request failed */
	blockchain_tx_failed = 'blockchain/transaction-failed', /** Blockchain transaction: execution as faild */
	blockchain_wallet_not_found = 'blockchain/wallet-not-found', /** Blockchain wallet: not found */
	db_delete_failed = 'database/delete-failed', /** Database delete: execution as faild */
	db_insert_failed = 'database/insert-failed', /** Database insert: execution as faild */
	db_update_failed = 'database/update-failed', /** Database update: execution as faild */
	db_select_failed = 'database/select-failed', /** Database select: execution as faild */
	disposable_email_domain_insert_failed = 'disposable-email-domain/insert-failed', /** Disposable email domain insert failed */
	disposable_email_domain_not_found = 'disposable-email-domain/not-found', /** Disposable email domain not found */
	disposable_email_domain_not_updated = 'disposable-email-domain/not-updated', /** Disposable email domain not updated */
	disposable_email_domain_select_failed = 'disposable-email-domain/select-failed', /** Disposable email domain select failed */
	donate_failed = 'donate/failed', /** Donate failed */
	donate_max_per_day_exceeded = 'donate/max-per-day-exceeded', /** Donate max per day exceeded */
	file_load_failed = 'file/load-failed', /** File load failed */
	internal_server_error = 'internal/server-error', /** Api fail to execute */
	kyc_already_exists = 'kyc/already-exists', /** KYC status: already exists */
	kyc_bad_user_input = 'kyc/bad-user-input', /** KYC status: bad user input */
	kyc_duplicate = 'kyc/duplicate', /** KYC status: duplicate */
	kyc_not_found = 'kyc/not-found', /** KYC of user not found */
	kyc_redacted = 'kyc/redacted', /** KYC status: redacted */
	kyc_create_failed = 'kyc/create-failed', /** KYC create: execution as faild */
	kyc_update_failed = 'kyc/update-failed', /** KYC update: execution as faild */
	media_vector_bad_dihedral = 'media-vector/bad-dihedral', /** Media vector bad dihedral */
	media_vector_delete_failed = 'media-vector/delete-failed', /** Media vector delete failed */
	media_vector_insert_failed = 'media-vector/insert-failed', /** Media vector insert failed */
	media_vector_not_found = 'media-vector/not-found', /** Media vector not found */
	media_vector_update_failed = 'media-vector/update-failed', /** Media vector update failed */
	moderation_failed = 'moderation/failed', /** The media failed the moderation validation */
	notation_score_too_low = 'notation/score-too-low', /** Notation score too low */
	notation_failed = 'notation/failed', /** Notation failed */
	notification_failed = 'notification/failed', /** Notification: failed */
	openai_api_analysis_error = 'openai/api-analysis-error', /** OpenAI analysis failed */
	openai_api_error = 'openai/api-error', /** OpenAI API error */
	openai_api_scoring_error = 'openai/api-scoring-error', /** OpenAI scoring failed */
	openai_bad_json_format = 'openai/bad-json-format', /** OpenAI response parsing as failed */
	openai_failed = 'openai/failed', /** OpenAI request failed */
	openai_not_implemented = 'openai/not-implemented', /** OpenAI request not implemented */
	parameter_invalid = 'parameter/invalid', /** Api request receive wrong data parameter */
	pdqhash_failed = 'pdqhash/failed', /** PDQHash failed */
	post_not_found = 'post/not-found', /** Post not found */
	post_rejected = 'post/rejected', /** Post rejected */
	post_retries_exceeded = 'post/retries-exceeded', /** Post retries limit exceeded */
	post_update_failed = 'post/update-failed', /** Post update: execution as faild */
	profile_pic_not_found = 'profile-pic/not-found', /** Profile picture not found */
	profile_pic_original_not_found = 'profile-pic/original-not-found', /** Profile picture original not found */
	profile_pic_rejected = 'profile-pic/rejected', /** Profile picture rejected */
	profile_pic_retries_exceeded = 'profile-pic/retries-exceeded', /** Profile picture retries limit exceeded */
	prompt_not_active = 'prompt/not-active', /** Prompt not active */
	prompt_not_found = 'prompt/not-found', /** Prompt not found */
	prompt_not_paid = 'prompt/not-paid', /** Prompt not paid */
	prompt_rejected = 'prompt/rejected', /** Prompt rejected */
	relayer_not_found = 'relayer/not-found', /** Relayer not found */
	reward_retry_failed = 'reward/retry-failed', /** Reward retry failed */
	rpc_failed = 'rpc/failed', /** RPC request failed */
	rpc_not_active = 'rpc/not-active', /** RPC not active */
	rpc_not_found = 'rpc/not-found', /** RPC not found */
	sms_failed = 'sms/failed', /** Send SMS failed */
	sms_limit_exceeded = 'sms/limit-exceeded', /** Send SMS failed: limit exceeded */
	storage_clear_post_folder_failed = 'storage/clear-post-folder-failed', /** Storage clear post folder failed */
	storage_clear_user_folder_failed = 'storage/clear-user-folder-failed', /** Storage clear user folder failed */
	storage_delete_image_failed = 'storage/delete-image-failed', /** Storage delete image failed */
	storage_delete_base64_failed = 'storage/delete-base64-failed', /** Storage delete base64 failed */
	storage_delete_uint8_failed = 'storage/delete-uint8-failed', /** Storage delete uint8Array failed */
	storage_error = 'storage/error', /** Storage error */
	storage_file_not_found = 'storage/file-not-found', /** Storage file not found */
	stripe_create_session_failed = 'stripe/create-session-failed', /** Stripe create session failed */
	stripe_create_ephemeral_key_failed = 'stripe/create-ephemeral-key-failed', /** Stripe create ephemeral key failed */
	stripe_redact_failed = 'stripe/redact-failed', /** Stripe redact failed */
	stripe_retrieve_data_failed = 'stripe/retrieve-data-failed', /** Stripe retrieve data failed */
	stripe_retrieve_sensitive_data_failed = 'stripe/retrieve-sensitive-data-failed', /** Stripe retrieve sensitive data failed */
	stripe_session_failed = 'stripe/session-failed', /** Stripe session failed */
	stripe_verify_document_failed = 'stripe/verify-document-failed', /** Stripe verify document failed */
	stripe_verify_fingerprint_failed = 'stripe/verify-fingerprint-failed', /** Stripe verify fingerprint failed */
	token_disabled = 'token/disabled', /** Token disabled */
	token_not_found = 'token/not_found', /** Token not found */
	token_rejected = 'token/rejected', /** Token rejected */
	transaction_already_processed = 'transaction/already-processed', /** Transaction already processed */
	transaction_fee_update_failed = 'transaction/fee-update-failed', /** Transaction fee update: execution has failed */
	transaction_not_found = 'transaction/not-found', /** Transaction not found */
	transaction_type_not_implemented = 'transaction/type-not-implemented', /** Transaction type not implemented */
	transaction_update_failed = 'transaction/update-failed', /** Transaction update: execution has failed */
	unauthorized = 'unauthorized', /** Api request unauthorized */
	user_email_already_sent = 'user/email-already-sent', /** User email already sent */
	user_email_not_found = 'user/email-not-found', /** User email not found */
	user_email_sent_failed = 'user/email-sent-failed', /** User email sent failed */
	user_not_found = 'user/not-found', /** User not found */
	user_update_failed = 'user/update-failed', /** User update: execution as faild */
	user_verification_failed = 'user/verification-failed', /** User verification failed */
	user_verification_phone_already_used = 'phone-already-used', /** User verification failed: invalid mobile phone */
	wallet_not_found = 'wallet/not-found', /** Wallet not found */
	wallet_invalid = 'wallet/invalid', /** Wallet invalid */
}

export const HttpErrorCodes: { [key: string]: number } = {
	'auth/not-authenticated': 403, /** Api request not authenticated */
	'blockchain/transaction-failed': 500, /** Blockchain transaction: execution as faild */
	'blockchain/invalid-amount': 400, /** Blockchain transaction: invalid amount */
	'blockchain/unauthorized': 403, /** Blockchain transaction: unauthorized */
	'blockchain/invalid-wallet': 400, /** Blockchain wallet: invalid */
	'blockchain/wallet-not-found': 404, /** Blockchain wallet: not found */
	'database/delete-failed': 500, /** Database delete: execution as faild */
	'database/insert-failed': 500, /** Database insert: execution as faild */
	'database/update-failed': 500, /** Database update: execution as faild */
	'database/select-failed': 500, /** Database select: execution as faild */
	'notification/failed': 500, /** Notification: failed */
	'internal/server-error': 500, /** Api fail to execute */
	'moderation/failed': 500, /** The media failed the moderation validation */
	'parameter/invalid': 400, /** Api request receive wrong data parameter */
	'post/rejected': 400, /** Post rejected by moderation */
	'profile-pic/rejected': 400, /** Profile picture rejected */
	'sms/failed': 500, /** Send SMS failed */
	'sms/limit-exceeded': 403, /** Send SMS failed: limit exceeded */
	'storage/error': 500, /** Storage error */
	'unauthorized': 403, /** Api request unauthorized */
}
