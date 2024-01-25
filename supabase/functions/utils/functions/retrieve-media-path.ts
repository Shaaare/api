export const retrieveMediaPath = (url: string, table: string): string => {
	if(table === 'post') return new URL(url).pathname.replace(/.*?(?=post)/, '')
	if(table === 'user') return new URL(url).pathname.replace(/.*?(?=user)/, '')
	return ''
}