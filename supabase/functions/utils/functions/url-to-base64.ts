export const imageUrlToBase64 = async (url: string): Promise<string> => {
	const response = await fetch(url)
	const blob = await response.blob()
	if (blob.type !== 'image/jpeg') throw new Error(`Content type ${blob.type} not supported from ${url}`)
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