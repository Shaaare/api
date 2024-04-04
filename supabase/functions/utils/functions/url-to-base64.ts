const IMAGE_TYPE_WHITELISTED = JSON.parse(Deno.env.get('IMAGE_TYPE_WHITELISTED') || '["image/jpeg"]') as string[]

export const imageUrlToBase64 = async (url: string): Promise<string> => {
	console.log({ IMAGE_TYPE_WHITELISTED })

	const response = await fetch(url)
	if (response.status !== 200)
		throw new Error(`Fetch error ${response.status} from ${url}: ${response.statusText}`)

	const blob = await response.blob()
	if (!IMAGE_TYPE_WHITELISTED.includes(blob.type)) throw new Error(`Content type ${blob.type} not supported from ${url}`)
	const reader = new FileReader()
	reader.readAsDataURL(blob)
	return new Promise((resolve, reject) => {
		reader.onloadend = () => {
			const result = reader.result as string
			const base64Data = result.split(',')[1]
			resolve(base64Data)
		}
		reader.onerror = (error) => {
			reject(error)
		}
	})
}