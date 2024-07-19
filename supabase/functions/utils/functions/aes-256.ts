import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'
import { Buffer } from 'node:buffer'

// const AES_KEY = Deno.env.get('AES_KEY') || null // 256 bits
// const AES_AAD = Deno.env.get('AES_AAD') || null // 128 bits
const ALGORITHM = 'aes-256-gcm'

type EncryptParams = { data: string, AES_KEY: string | null, AES_AAD: string | null }

export const encrypt = ({ data, AES_KEY, AES_AAD }: EncryptParams): string => {
	const AAD = AES_AAD ? Buffer.from(AES_AAD) : null
	if (!AES_KEY) throw new Error('AES_KEY is not correctly defined.')
	if (!AAD) throw new Error('AES_AAD is not correctly defined.')
	const key = Buffer.from(AES_KEY, 'hex')
	const iv = randomBytes(12) // 96 bits for GCM

	const cipher = createCipheriv(ALGORITHM, key, iv)
	cipher.setAAD(AAD)
	let encrypted = cipher.update(data, 'utf8')
	encrypted = Buffer.concat([encrypted, cipher.final()])
	const tag = cipher.getAuthTag()
	return Buffer.concat([iv, encrypted, tag]).toString('hex')
}

export const decrypt = ({ data, AES_KEY, AES_AAD }: EncryptParams): string => {
	const AAD = AES_AAD ? Buffer.from(AES_AAD) : null
	if (!AES_KEY) throw new Error('AES_KEY is not correctly defined.')
	if (!AAD) throw new Error('AES_AAD is not correctly defined.')
	const key = Buffer.from(AES_KEY, 'hex')

	const dataBuffer = Buffer.from(data, 'hex')
	const iv = Buffer.from(dataBuffer.subarray(0, 12)) // Les 12 premiers octets sont l'IV
	const tag = Buffer.from(dataBuffer.subarray(dataBuffer.length - 16)) // Les 16 derniers octets sont le tag
	const encryptedText = Buffer.from(dataBuffer.subarray(12, dataBuffer.length - 16)) // Le reste est le texte chiffré

	const decipher = createDecipheriv(ALGORITHM, key, iv)
	decipher.setAAD(AAD)
	decipher.setAuthTag(tag)
	let decrypted = decipher.update(encryptedText)
	decrypted = Buffer.concat([decrypted, decipher.final()])
	return decrypted.toString('utf8')
}