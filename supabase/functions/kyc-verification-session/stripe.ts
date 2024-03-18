import { Buffer } from 'https://deno.land/std@0.166.0/node/internal/buffer.mjs'
import Stripe from 'npm:stripe@14.19.0'
import { InvokeCommand, LambdaClient } from 'https://esm.sh/@aws-sdk/client-lambda'
import { UserRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { genFingerprint, flatenFullname, checkUniqueFingerprint } from './fingerprint.ts'
import { convertBirthdayToDob } from './fingerprint.ts'

const apiVersion = '2023-10-16'

export const makeStripeClientProvider = (): Stripe => {
	const apiKey = Deno.env.get('STRIPE_API_KEY') || ''
	return new Stripe(apiKey, {
		apiVersion,
		typescript: true,
	})
}

export const createStripeSession = async (
	userId: number,
	walletAddress: string,
	stripe: Stripe,
	logger: Logger,
): Promise<Stripe.Identity.VerificationSession> => {
	try {
		const createdVerificationSession = await stripe.identity.verificationSessions.create({
			type: 'document',
			metadata: {
				userId,
				walletAddress,
			},
		})
		return createdVerificationSession
	} catch (e) {
		logger.error(ErrorCodes.stripe_create_session_failed, e)
		throw new Error(`Fail to create stripe session for user ${userId}.`)
	}
}

export const createEphemeralKey = async (
	sessionId: string,
	stripe: Stripe,
	logger: Logger,
): Promise<Stripe.EphemeralKey> => {
	try {
		const ephemeralKey = await stripe.ephemeralKeys.create(
			{ verification_session: sessionId },
			{
				apiVersion,
			},
		)
		return ephemeralKey
	} catch (e) {
		logger.error(ErrorCodes.stripe_create_ephemeral_key_failed, e)
		throw new Error('Fail to create stripe ephemeral key.')
	}
}

export const validateEvent = async (
	payload: string,
	signature: string,
	stripe: Stripe,
): Promise<Stripe.Event> => {
	const endpointSecret = Deno.env.get('STRIPE_IDENTITY_WEBHOOK_SECRET') || ''
	return await stripe.webhooks.constructEventAsync(payload, signature, endpointSecret)
}

export type VerifyDocumentSessionResponse = VerifyKycFingerprintResponse & {
	documentMetadata: {
		userId?: string
		rewardAddress?: string
	}
}

export const verifyDocumentSession = async (
	user: UserRecord,
	sessionId: string,
	logger: Logger,
): Promise<VerifyDocumentSessionResponse> => {
	const userFullName = user.full_name ? user.full_name : ''
	const userBirthdate = user.birthdate ? user.birthdate : ''

	/** Retrieve some data from the stripe document */
	let documentData: DocumentData
	try {
		documentData = await retrieveFromDocument(sessionId)
	} catch (e) {
		logger.error(ErrorCodes.stripe_retrieve_data_failed, e)
		throw new Error(`Fail to retrieve data from stripe document for user ${user.id}.`)
	}

	/** Retrieve sensible data from stripe document */
	let documentDob: Stripe.Identity.VerificationSession.VerifiedOutputs.Dob
	try {
		documentDob = await retrieveSensitive(sessionId, logger)
	} catch (e) {
		logger.error(ErrorCodes.stripe_retrieve_sensitive_data_failed, e)
		throw new Error(`Fail to retrieve sensitive data from stripe document for user ${user.id}.`)
	}

	const curentUserDob = convertBirthdayToDob(userBirthdate)

	let fingerprintData: VerifyKycFingerprintResponse
	try {
		fingerprintData = await verifyKycFingerprint(
			user.id,
			userFullName,
			documentData.documentFirstName,
			documentData.documentLastName,
			curentUserDob,
			documentDob,
			logger,
		)
	} catch (e) {
		logger.error(ErrorCodes.stripe_verify_fingerprint_failed, e)
		throw new Error(`Fail to verify fingerprint for user ${user.id}.`)
	}

	return {
		...fingerprintData,
		documentFingerprint: fingerprintData.documentFingerprint,
		documentMetadata: {
			userId: documentData.userId,
			rewardAddress: documentData.rewardAddress,
		},
	}
}

export type DocumentData = {
	userId: string
	rewardAddress: string
	documentLastName: string
	documentFirstName: string
	// documentDob: Dob | null
}

const retrieveFromDocument = async (sessionId: string): Promise<DocumentData> => {
	const stripe = await makeStripeClientProvider()
	const { verified_outputs, last_verification_report, metadata } = await stripe.identity.verificationSessions.retrieve(
		sessionId,
	)
	/** Retrieve the metadata */
	const { userId, rewardAddress } = metadata

	if (verified_outputs) {
		const { last_name, first_name } = verified_outputs
		if (!last_name || !first_name) throw new Error('Verified outputs not found')
		return { documentFirstName: first_name, documentLastName: last_name, userId, rewardAddress }
	}
	const verificationReport = await stripe.identity.verificationReports.retrieve(last_verification_report as string)

	const { last_name, first_name } = verificationReport.document as Stripe.Identity.VerificationReport.Document
	if (!last_name || !first_name) throw new Error('Verified outputs from report not found')

	return { documentFirstName: first_name, documentLastName: last_name, userId, rewardAddress }
}

export type Dob = Stripe.Identity.VerificationSession.VerifiedOutputs.Dob

interface LambdaResponse {
	statusCode: number
	headers: {
		[header: string]: string
	}
	body: string
}

const retrieveSensitive = async (sessionId: string, logger: Logger): Promise<Dob> => {
	const AWS_REGION = Deno.env.get('AWS_REGION') || ''
	const AWS_ACCESS_KEY_ID = Deno.env.get('AWS_ACCESS_KEY_ID') || ''
	const AWS_SECRET_ACCESS_KEY = Deno.env.get('AWS_SECRET_ACCESS_KEY') || ''
	const AWS_LAMBDA_FUNCTION_NAME = Deno.env.get('STRIPE_RESTRICTED_AWS_LAMBDA') || ''

	const lambdaClient = new LambdaClient({
		region: AWS_REGION,
		credentials: {
			accessKeyId: AWS_ACCESS_KEY_ID,
			secretAccessKey: AWS_SECRET_ACCESS_KEY,
		},
	})

	const invokeCommand = new InvokeCommand({
		FunctionName: AWS_LAMBDA_FUNCTION_NAME,
		Payload: JSON.stringify({ sessionId }),
	})

	const lambdaResponseClient = await lambdaClient.send(invokeCommand)

	if (lambdaResponseClient.Payload != undefined) {
		/** Parse lambda response */
		const lambdaReadableResponse = Buffer.from(lambdaResponseClient.Payload).toString()
		let lambdaResponse: LambdaResponse
		try {
			lambdaResponse = JSON.parse(lambdaReadableResponse)
		} catch (e) {
			logger.debug({ lambdaReadableResponse })
			logger.error(ErrorCodes.internal_server_error, e)
			throw new Error('Fail to parse lambda response.')
		}
		logger.debug({ lambdaResponse })
		if (!lambdaResponse.body) throw new Error('Lambda response body is undefined.')

		/** DOB Response */
		let dob: Dob
		try {
			dob = JSON.parse(lambdaResponse.body)
		} catch (e) {
			logger.error(ErrorCodes.internal_server_error, e)
			throw new Error('Fail to parse DOB from body response.')
		}
		return dob
	} else {
		throw new Error('Payload from lambda response is undefined')
	}
}

export type VerifyKycFingerprintResponse = {
	isTrueFullname: boolean
	isTrueDob: boolean
	isTrueFingerprint: boolean
	documentFingerprint: string
	isUniqueFingerprint: boolean
}

// KycFingerprintStrategy execute
const verifyKycFingerprint = async (
	currentUserId: number,
	currentUserFullName: string,
	documentFirstName: string,
	documentLastName: string,
	currentUserDob: Dob,
	documentDob: Dob,
	logger: Logger,
): Promise<VerifyKycFingerprintResponse> => {
	const response: VerifyKycFingerprintResponse = {
		isTrueFullname: false,
		isTrueDob: false,
		isTrueFingerprint: false,
		documentFingerprint: '',
		isUniqueFingerprint: false,
	}
	/** Compare Fullname */
	const { isValidFullname, docFlattenFullname, userFlattenFullname } = compareFullname(
		documentFirstName,
		documentLastName,
		currentUserFullName,
	)
	response.isTrueFullname = isValidFullname

	/** Compare DOB  */
	const isValidDob = compareDob(documentDob, currentUserDob)
	response.isTrueDob = isValidDob

	if (!response.isTrueFullname && !response.isTrueDob) {
		response.isTrueFingerprint = false
		return response
	}
	/** Create and compare fingerprint */
	const flatDoc = {
		flattenFullname: docFlattenFullname,
		dob: documentDob,
	}
	const flatCurrentUser = {
		flattenFullname: userFlattenFullname,
		dob: currentUserDob,
	}
	const isValidFingerprint = await compareFingerprint(flatDoc, flatCurrentUser)
	response.isTrueFingerprint = isValidFingerprint.isValid
	response.documentFingerprint = isValidFingerprint.docFingerprint

	/** Check fingerprint unicity */
	if (!response.isTrueFingerprint) return response
	const fingerprintUnicity = await checkUniqueFingerprint(response.documentFingerprint, currentUserId, logger)

	response.isUniqueFingerprint = fingerprintUnicity.isUnique

	return response
}

const compareFullname = (
	documentFirstName: string,
	documentLastName: string,
	currentUserFullName: string,
): {
	isValidFullname: boolean
	docFlattenFullname: string
	userFlattenFullname: string
} => {
	const docFlattenFullname = flatenFullname(`${documentFirstName} ${documentLastName}`)
	const userFlattenFullname = flatenFullname(currentUserFullName)
	return {
		isValidFullname: docFlattenFullname === userFlattenFullname,
		docFlattenFullname,
		userFlattenFullname,
	}
}

// Compare doc and user DOB
const compareDob = (documentDob: Dob, currentUserDob: Dob): boolean => {
	const docDob = `${documentDob.day}${documentDob.month}${documentDob.year}`
	const userDob = `${currentUserDob.day}${currentUserDob.month}${currentUserDob.year}`
	return docDob === userDob
}

const compareFingerprint = async (
	doc: { flattenFullname: string; dob: Dob },
	currentUser: { flattenFullname: string; dob: Dob },
): Promise<{
	isValid: boolean
	docFingerprint: string
	userFingerprint: string
}> => {
	// Build and Verify if fingerprint already exist in database
	const docFingerprint = await genFingerprint(doc.flattenFullname, doc.dob)
	const userFingerprint = await genFingerprint(currentUser.flattenFullname, currentUser.dob)
	return {
		isValid: docFingerprint === userFingerprint,
		docFingerprint,
		userFingerprint,
	}
}

export const handleRedactedUser = async (sessionId: string): Promise<Stripe.Identity.VerificationSession> => {
	const stripe = await makeStripeClientProvider()
	return await stripe.identity.verificationSessions.redact(sessionId)
}
