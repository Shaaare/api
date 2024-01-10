type ErrorCodesOld =
	| 'common/wrong-data-parameter' /** Api request receive wrong data parameter */
	| 'common/constraint-error' /** A constraint error eg: duplicate values */
	| 'common/token-expired-or-invalid' /** Token expired or invalid */
	| 'common/not-enough-privilege' /** User has not enough privilege. eg: write to a private group as a guest. */
	| 'common/forbidden-request' /** User tries to do something incorrect eg: follow himself */
	| 'common/not-found' /** User tries to do something on a not found resource eg: update a non existing group */
	| 'common/rate-limit-exceeded' /** A rate limit has been exceeded */
	| 'common/retries-limit-reached' /** A retry limit has been reached */
	| 'common/internal' /** Unknown error */
	| 'common/images/format-dont-supported' /** Image MIME type is not supported */
	| 'common/image/unsafe' /** Unsafe image detected  */
	| 'common/images/blur-error' /** An error occurred while blurring an image */
	| 'common/sounds/format-dont-supported' /** Sound MIME type is not supported */
	| 'common/video/format-dont-supported' /** Video MIME type is not supported */
	| 'common/media/upload-error' /** An error occurend while uploading*/
	| 'common/media/remove-error' /** An error occurred while removing a media */
	| 'common/media/not-found-error' /** Media not found */
	| 'user/username-already-used' /** User name already used */
	| 'user/pin-mismatch' /** User pin not match */
	| 'user/user-request-exceeded' /** User request count has been exceeded */
	| 'user/user-not-logged-in' /** User not logged in */
	| 'email/invalid-domain' /** User email has a disposable email */
	| 'email/already-in-use' /** User email already use by an other user */
	| 'profile/post-denied' /** You are not allowed to post to this profile */
	| 'profile/repost-denied' /** You are not allowed to repost to this profile */
	| 'transaction/network-not-whitelisted' /** Error not whitelisted */
	| 'transaction/function-not-whitelisted'
	| 'transaction/function-call-not-matches-signature'
	| 'transaction/user-not-verified'
	| 'transaction/not-enough-funds'
	| 'transaction/execution-failed'
	| 'transaction/contract-not-whitelisted'
	| 'transaction/not-authorized-function'
	| 'transaction/not-authorized-transaction-receiver'
	| 'transaction/pending-transaction-conflict'
	| 'group/access-denied'
	| 'group/post-denied' /** You are not allowed to post to this group */
	| 'post/delete-denied' /** You are not allowed to delete to this post */
	| 'post/nft-required' /** Your must required to be an NFT for this operation */
	| 'post/too-much-repost' /** You have already reposted this activity ${countCurrentReposts} times */
	| 'post/price-mismatch-transaction'
	| 'post/paid-post-text-content-too-short' /** You are not allowed to create short text only paid post */
	| 'post/picture-not-found' /** The requested picture is not found */
	| 'post/picture-count-not-match' /** Picture count not match with request */
	| 'post/picture-blur-error' /** An error occured while blurring post*/
	| 'post/nft-modification-denied' /** Cannot update an nft post */
	| 'post/maximum-pictures-reach' /** Reach post image gallery size limit */
	| 'post/empty-content-not-allowed' /** Post content should not be empty */
	| 'transaction/ipfs-missing-file' /** Missing file to send to IPFS */
	| 'transaction/not-owner-of-nft' /** You are not the owner of this Nft */
	| 'push-notification/user-not-registered' /** User has not been registered */
	| 'push-notification/native-api-error' /** An error occured with the native api while sending notification */
	| 'push-notification/deny-ourselves-error' /** You cannot send push notification to ourselves  */
	| 'push-notification/already-sent-error' /** You cannot send same push notification */
	| 'transaction/rejected-meta-transaction' /** Transaction has been rejected */
	| 'transaction/gas-parameters-missing' /** Transaction gas parameters missing */
	| 'transaction/transaction-wait-error' /** Failed to execute wait methode */
	| 'transaction/claim-time-limit-not-passed'

export enum ErrorCodes {
	internal = 'common/internal',
	tx_failed= 'transaction/execution-failed',
	wrong_data_parameter = 'common/wrong-data-parameter', /** Api request receive wrong data parameter */
}