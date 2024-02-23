export const retrieveMediaPath = (url: string, table: string): string => {
	if(table === 'post') return new URL(url).pathname.replace(/.*?(?=post)/, '')
	if(table === 'user') return new URL(url).pathname.replace(/.*?(?=user)/, '')
	return ''
}

export const retrieveMediaFolder = (url: string | null | undefined, table: string): string | undefined => {
	let folder: string | undefined
	
	if(url) {
		const path = retrieveMediaPath(url, table)
		if(path) {
		/** Retrieve folder without file name */
			const pathArray = path.split('/')
			pathArray.pop()
			folder = pathArray.join('/')
		}
	}

	return folder
}