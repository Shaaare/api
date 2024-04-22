import { BASE64_EXTENTION, UINT8_EXTENTION } from './image-optimizer.ts'

const isValidPath = (path: string): boolean => {
	const pattern = /^([a-zA-Z]+):\/\//
	const match = path.match(pattern)
	if (match) return false
	return true
}

const getFileExtension = (value: string) => {
	return value.split('.').pop()
}

const getFileName = (value: string) => {
	let fileName: string | null = null
	const fullFileName = value.split('/').pop()
	if (fullFileName) {
		/** File name without extention */
		const extention = getFileExtension(fullFileName)
		if (extention) fileName = fullFileName.replace(`.${extention}`, '')
		else fileName = fullFileName
	}
	return fileName
}

export const getMetadataPath = (originalPath: string) => {
	if (!isValidPath(originalPath)) return null

	const fileName = getFileName(originalPath)
	if (!fileName) return null

	const basePath = originalPath.split(fileName).shift()
	if (!basePath) return null

	return `${basePath}${fileName}.txt`
}

export const getBase64Path = (originalPath: string): string | null => {
	if (!isValidPath(originalPath)) return null

	const fileName = getFileName(originalPath)
	if (!fileName) return null

	const basePath = originalPath.split(fileName).shift()
	if (!basePath) return null

	return `${basePath}${fileName}${BASE64_EXTENTION}`
}

export const getUint8Path = (originalPath: string): string | null => {
	if (!isValidPath(originalPath)) return null

	const fileName = getFileName(originalPath)
	if (!fileName) return null

	const basePath = originalPath.split(fileName).shift()
	if (!basePath) return null

	return `${basePath}${fileName}${UINT8_EXTENTION}`
}