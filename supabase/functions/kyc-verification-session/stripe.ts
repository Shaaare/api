import Stripe from 'npm:stripe@14.19.0'
import { KycRecord, KycStatus, UserRecord } from '../utils/types/common-types.ts'
import { Logger } from '../utils/error/logger.ts'
import { ErrorCodes } from '../utils/error/codes.error.ts'
import { createFingerprint, flatenFullname, isUniqueFingerprint } from './fingerprint.ts'
import { convertBirthdayToDob } from './fingerprint.ts'
import { InvokeCommand, LambdaClient } from 'https://esm.sh/@aws-sdk/client-lambda'
import { Buffer } from 'https://deno.land/std@0.166.0/node/internal/buffer.mjs'

interface StripeIdentityHandleEventResponse {
	status: KycStatus
	retries: number
	session_id: string
	last_error?: string | null
}
const apiVersion = '2023-10-16'

const makeStripeClientProvider = (): Stripe => {
	const apiKey = Deno.env.get('STRIPE_API_KEY') || ''
	const stripe = new Stripe(apiKey, {
		apiVersion,
		typescript: true,
	})
	return stripe
}

export const createStripeSession = async (
	userId: number,
	walletAddress: string,
	logger: Logger,
): Promise<Stripe.Identity.VerificationSession> => {
	try {
		const stripe = await makeStripeClientProvider()
		const createdVerificationSession = await stripe.identity.verificationSessions.create({
			type: 'document',
			metadata: {
				userId,
				walletAddress,
			},
		})
		return createdVerificationSession
	} catch (error) {
		logger.error(
			ErrorCodes.internal_server_error,
			`Fail to create verification session of user ${userId} with: ${JSON.stringify(error)}`,
		)
		throw new Error('Fail to create session.')
	}
}

export const createEphemeralKey = async (
	sessionId: string,
	userId: number,
	logger: Logger,
): Promise<Stripe.EphemeralKey> => {
	try {
		const stripe = await makeStripeClientProvider()
		const ephemeralKey = await stripe.ephemeralKeys.create(
			{ verification_session: sessionId },
			{
				apiVersion,
			},
		)
		return ephemeralKey
	} catch (error) {
		logger.error(
			ErrorCodes.internal_server_error,
			`Fail to create ephemeral key of user ${userId} with: ${JSON.stringify(error)}`,
		)
		throw new Error('Fail to create session.')
	}
}

export const validateEvent = async (
	payload: string,
	signature: string,
	logger: Logger,
): Promise<Stripe.Event | Response> => {
	try {
		const endpointSecret = Deno.env.get('STRIPE_IDENTITY_WEBHOOK_SECRET') || ''
		const stripe = await makeStripeClientProvider()
		const eventValidation = await stripe.webhooks.constructEventAsync(payload, signature, endpointSecret)
		return eventValidation
	} catch (error) {
		return logger.fatalError(ErrorCodes.internal_server_error, `Fail to validate stripe event with: ${error}`)
	}
}

export const handleStripeEvent = (
	event: Stripe.Event,
	currentUserKyc: KycRecord,
	receivedLastError: Stripe.Identity.VerificationSession.LastError | null,
): StripeIdentityHandleEventResponse => {
	const limitKycRetries = Number(Deno.env.get('KYC_RETRIES_LIMIT')) || 3
	const { retries, session_id, last_error } = currentUserKyc
	const updatedLastError = receivedLastError ? receivedLastError.code : last_error || ''
	switch (event.type) {
		case 'identity.verification_session.requires_input':
			if (retries < limitKycRetries)
				return {
					status: 'requires_input',
					retries: retries + 1,
					session_id: session_id,
					last_error: updatedLastError,
				}
			return { status: 'redacted', retries, session_id: session_id }

		case 'identity.verification_session.processing':
			return { status: 'processing', retries, session_id: session_id, last_error: updatedLastError }

		case 'identity.verification_session.verified':
			return { status: 'verified', retries, session_id: session_id, last_error: updatedLastError }
		default:
			throw new Error('Unknow event')
	}
}

export const handleVerifiedUser = async (
	logger: Logger,
	sessionId: string,
	foundedUser: UserRecord,
): Promise<{
	status: KycStatus
	fingerprint?: string
}> => {
	logger.info(`User ${foundedUser.id} has been verified by stripe.`)
	const { isUniqueFingerprint, isTrueFullname, isTrueDob, documentFingerprint } = await verifyDocumentSession(
		foundedUser,
		sessionId,
		logger,
	)
	if (!isTrueFullname || !isTrueDob) {
		return { status: 'bad_user_input', fingerprint: documentFingerprint }
	}
	if (!isUniqueFingerprint && isTrueFullname && isTrueDob) {
		/** Mark user as duplicate if fingerprint already exist in database */
		logger.error(ErrorCodes.kyc_status_duplicated, `User ${foundedUser.id} will be marked as duplicate.`)
		return { status: 'duplicate' }
	}
	/** add fingerprint to user KYC */
	return {
		fingerprint: documentFingerprint,
		status: 'verified',
	}
}

type VerifyDocumentSessionResponse = VerifyKycFingerprintResponse & {
	documentMetadata: {
		userId?: string
		rewardAddress?: string
	}
}

export const verifyDocumentSession = async (
	foundedUser: UserRecord,
	sessionId: string,
	logger: Logger,
): Promise<VerifyDocumentSessionResponse> => {
	const userFullName = foundedUser.full_name ? foundedUser.full_name : ''
	const userBirthdate = foundedUser.birthdate ? foundedUser.birthdate : ''

	/** Retrieve some data from the stripe document */
	const documentdata = await retrieveFromDocument(sessionId)

	/** Retrieve sensible data from stripe document */
	const documentDob = await retrieveSensisitive(sessionId)

	const curentUserDob = convertBirthdayToDob(userBirthdate)

	const verifyKycFingerprintResponse = await verifyKycFingerprint(
		foundedUser.id,
		userFullName,
		documentdata.documentFirstName,
		documentdata.documentLastName,
		curentUserDob,
		documentDob,
		logger,
	)

	return {
		...verifyKycFingerprintResponse,
		documentFingerprint: verifyKycFingerprintResponse.documentFingerprint,
		documentMetadata: {
			userId: documentdata.userId,
			rewardAddress: documentdata.rewardAddress,
		},
	}
}

export type RetrieveFromDocumentResponse = {
	userId: string
	rewardAddress: string
	documentLastName: string
	documentFirstName: string
	// documentDob: Dob | null
}

const retrieveFromDocument = async (sessionId: string): Promise<RetrieveFromDocumentResponse> => {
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

const retrieveSensisitive = async (sessionId: string): Promise<Dob> => {
	const AWS_REGION = Deno.env.get('AWS_REGION') || ''
	const AWS_ACCESS_KEY_ID = Deno.env.get('AWS_ACCESS_KEY_ID') || ''
	const AWS_SECRET_ACCESS_KEY = Deno.env.get('AWS_SECRET_ACCESS_KEY') || ''
	const AWS_LAMBDA_FUNCTION_NAME = Deno.env.get('STRIPE_RESTRICTED_AWS_LAMBDA') || ''

	try {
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
			console.log('1')
			const lambdaReadableResponse = Buffer.from(lambdaResponseClient.Payload).toString()
			console.log('2', lambdaReadableResponse)

			const lambdaResponse: LambdaResponse = JSON.parse(lambdaReadableResponse)
			console.log('3', lambdaResponse)

			return JSON.parse(lambdaResponse.body) as Dob
		} else {
			throw new Error('Payload from lambda response is undefined')
		}
	} catch (error) {
		throw new Error(error)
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
	const fingerprintUnicity = await isUniqueFingerprint(response.documentFingerprint, currentUserId, logger)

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
	const docFingerprint = await createFingerprint(doc.flattenFullname, doc.dob)
	const userFingerprint = await createFingerprint(currentUser.flattenFullname, currentUser.dob)
	return {
		isValid: docFingerprint === userFingerprint,
		docFingerprint,
		userFingerprint,
	}
}

export const handleRedactedUser = async (sessionId: string): Promise<Stripe.Identity.VerificationSession> => {
	const stripe = await makeStripeClientProvider()
	const createdVerificationSession = await stripe.identity.verificationSessions.redact(sessionId)
	return createdVerificationSession
}
