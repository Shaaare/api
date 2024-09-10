import { SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { TransactionReceipt, formatEther } from 'npm:ethers@6.12.1'
import { Logger } from '../utils/error/logger.ts'
import { TransactionRecord, TransactionUpdate } from '../utils/types/common-types.ts'
import { Database } from '../utils/database/types/database.types.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { sendNotification } from '../utils/functions/send-notification.ts'
import { i18nInitializer } from '../utils/i18n/i18n.ts'
import { supabaseService } from '../utils/database/supabase-client.ts'

type SuccessTransactionParams = {
	data: TransactionRecord
	transaction: TransactionReceipt
	supabase: SupabaseClient<Database>
	logger: Logger
}

export const processSuccessTransaction = async ({ data, transaction, supabase, logger }: SuccessTransactionParams) => {
	const { hash } = transaction

	/** Check Status */
	if (transaction.status !== 1) throw new Error(`Transaction ${hash} is not success.`)

	/** Fees */
	let fees = 0.0
	const { gasUsed, gasPrice } = transaction
	if (!gasUsed) logger.error(ErrorCodes.internal_server_error, `Gas used not found on ${hash}.`)
	if (!gasPrice) logger.error(ErrorCodes.internal_server_error, `Gas price not found on ${hash}.`)
	if (gasUsed && gasPrice) {
		const gasCost = gasPrice * gasUsed
		fees = parseFloat(formatEther(gasCost))
	}
	logger.debug({ fees })

	/** Data to be updated */
	const date = new Date().toISOString()
	const newValues: TransactionUpdate = {
		status: 'success',
		fees,
		completed_at: date,
	}

	/** Update */
	const updateResponse = await supabase
		.from('transaction')
		.update(newValues)
		.eq('hash', hash)
		.eq('chain_id', data.chain_id)
		.select()
	if (updateResponse && updateResponse.error) {
		logger.warn(ErrorCodes.db_update_failed, updateResponse.error)
		throw new Error(`Update transaction success status has failed.`)
	}
	if (!updateResponse || !updateResponse.data || updateResponse.data.length === 0) {
		throw new Error(`Update transaction status has failed.`)
	}
	logger.success(`Transaction ${hash} has succeeded.`)

	/** Notify user */
	const txData = updateResponse.data
	if (txData && txData.length > 0) {
		let receiver_id: number | undefined
		const { amount, token_symbol, to, type } = txData[0]

		/** Default receiver */
		receiver_id = txData[0].user_id

		/** Receiver from donation */
		if (type === 'donation') {
			logger.debug(`User ${txData[0].user_id} has donated ${amount} ${token_symbol} to ${to}.`)
			if (to) {
				const walletData = await supabaseService
					.from('wallet')
					.select('*')
					.ilike('address', to)
				if (walletData.error) logger.error(ErrorCodes.wallet_not_found, walletData.error)
				if (walletData.data && walletData.data.length > 0) {
					receiver_id = walletData.data[0].user_id
				} else {
					logger.warn(ErrorCodes.wallet_not_found, `Wallet not found for address: ${to}`)
				}
			}
		}

		/** Send notification */
		if (receiver_id) {
			logger.debug(`Send notification to user: ${receiver_id}`)
			const i18n = i18nInitializer()
			const message = i18n.t('transaction.transfer-success', { amount, symbol: token_symbol })
			sendNotification({ user_id: receiver_id, message, supabase, logger })
				.then()
				.catch((err) => logger.error(ErrorCodes.notification_failed, err))
		}
	}
}