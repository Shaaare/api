import * as crypto from 'node:crypto'

const AES_KEY = Deno.env.get('AES_KEY') || null
const ALGORITHM = 'aes-256-cbc'

export const encrypt = (url: string): string => {
	if (!AES_KEY) throw new Error('AES_KEY is not defined.')
	const key = Buffer.from(AES_KEY, 'hex')
	const iv = crypto.randomBytes(16)
	const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(key), iv)
	const encryptedBuffer = cipher.update(url)
	const encrypted = Buffer.concat([encryptedBuffer, cipher.final()])
	return iv.toString('hex') + ':' + encrypted.toString('hex')
}

export const decrypt = (encryptedUrl: string): string => {
	if (!AES_KEY) throw new Error('AES_KEY is not defined.')
	const key = Buffer.from(AES_KEY, 'hex')
	const textParts = encryptedUrl.split(':')
	const iv = Buffer.from(textParts.shift()!, 'hex')
	const encryptedText = Buffer.from(textParts.join(':'), 'hex')
	const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(key), iv)
	const  encryptedBuffer = decipher.update(encryptedText)
	const decrypted = Buffer.concat([encryptedBuffer, decipher.final()])
	return decrypted.toString()
}