import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'

export const retrieveMediaPath = (url: string, table: string): string => {
	if(table === 'post') return new URL(url).pathname.replace(/.*?(?=post)/, '')
	if(table === 'user') return new URL(url).pathname.replace(/.*?(?=user)/, '')
	return ''
}

export const retrieveMediaFolder = (url: string | null, table: string): string | undefined => {	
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

export const fileList = async (url: string, table: string, supabase: SupabaseClient): Promise<string[]> => {
	const files: string[] = []
	const folder = retrieveMediaFolder(url, table)
	const { data } = await supabase
		.storage
		.from('global')
		.list(folder, {
			limit: 100,
			offset: 0,
			sortBy: { column: 'name', order: 'asc' },
		})
	if (data) data.forEach((file) => files.push(`${folder}/${file.name}`))
	return files
}

