const IMAGE_TYPE_WHITELISTED = JSON.parse(Deno.env.get('IMAGE_TYPE_WHITELISTED') || '["image/jpeg"]') as string[]

export const imageUrlToUint8Array = async (url: string): Promise<Uint8Array> => {
	try {
		const response = await fetch(url)
		
		if (response.status !== 200)
			throw new Error(`Fetch error ${response.status} from ${url}: ${response.statusText}`)

		/** Check image type */
		const contentType = response.headers.get('content-type')
		if (!contentType || !IMAGE_TYPE_WHITELISTED.includes(contentType))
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