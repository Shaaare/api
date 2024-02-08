import { WHITELISTED_IMAGE_TYPE } from '../constants/whitelists.ts'

export const imageUrlToUint8Array = async (url: string): Promise<Uint8Array> => {
	try {
		const response = await fetch(url)
		
		if (response.status !== 200) {
			throw new Error(`Fetch error ${response.status} from ${url}: ${response.statusText}`)
		}

		/** Check image type */
		const contentType = response.headers.get('content-type')
		if (!contentType || !WHITELISTED_IMAGE_TYPE.includes(contentType))
			throw new Error(`Content type ${contentType} not supported from ${url}`)

		/** Convert to Uint8Array */
		const arrayBuffer = await response.arrayBuffer()
		if(!arrayBuffer || arrayBuffer.byteLength === 0) throw new Error(`ArrayBuffer of media ${url} is empty.`)

		return new Uint8Array(arrayBuffer)
	} catch (e) {
		console.error(e)
		throw new Error(`Error file converting to Uint8Array from: ${url}`)
	}
}