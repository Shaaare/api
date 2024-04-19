import { FileObject } from 'npm:@supabase/storage-js@2.5.5'
import { SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { Logger } from '../error/logger.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { UserRecord } from '../types/common-types.ts'
import { PostRecord } from '../types/common-types.ts'

const API_URL = Deno.env.get('API_URL') || ''

export const isFile = (data: FileObject) => {
	let isRight = false

	/** If ID exist, it's a file */
	if (data.id && data.id !== '') isRight = true

	return isRight
}

export const isFolder = (data: FileObject) => {
	return !isFile(data)
}

type FileListParams = {
	path: string
	supabase: SupabaseClient
}

export const fileList = async ({ path, supabase }: FileListParams): Promise<string[]> => {
	const files: string[] = []
	const { data } = await supabase
		.storage
		.from('global')
		.list(path, {
			limit: 100,
			offset: 0,
			sortBy: { column: 'name', order: 'asc' },
		})
	if (data) {
		for (const file of data) {
			if (isFile(file)) files.push(`${path}/${file.name}`)
			else {
				const subFiles = await fileList({ path: `${path}/${file.name}`, supabase })
				files.push(...subFiles)
			}
		}
	}
	return files
}

type IsUnusedFileParams = {
	supabase: SupabaseClient
	logger: Logger
	path: string
}

const isUnusedUserFile = async ({ supabase, logger, path }: IsUnusedFileParams) => {
	let isRight = false

	if (!path.startsWith('user')) throw new Error(`${path} isn't a user file.`)
	const url = `${API_URL}/storage/v1/object/public/global/${path}`

	let user: UserRecord | null = null
	const response = await supabase
		.from('user')
		.select()
		.or(`profile_pic.eq.${url}`)
		.or(`profile_pic_original.eq.${url}`)
	if (response && response.data && response.data.length > 0) user = response.data[0]

	if (response.error) logger.error(ErrorCodes.internal_server_error, response.error)
	else if (!user) isRight = true

	return isRight
}

type GetUnusedFilesParams = {
  supabase: SupabaseClient
  logger: Logger
  folder: string
}

export const getUnusedUserFiles = async ({ supabase, logger, folder }: GetUnusedFilesParams): Promise<string[]> => {
	if (!folder.startsWith('user')) throw new Error(`${folder} isn't a user folder.`)
	const fileDeletionList: string[] = []

	const files = await supabase.storage.from('global').list(folder)
	if (files && files.data && files.data.length > 0) {
		for(const file of files.data){
			if (isFile(file)) {
				const path = `${folder}/${file.name}`
				const isUnused = await isUnusedUserFile({ supabase, logger, path })
				if (isUnused) fileDeletionList.push(path)
			} else {
				const subFiles = await getUnusedUserFiles({ supabase, logger, folder: `${folder}/${file.name}` })
				fileDeletionList.push(...subFiles)
			}
		}
	}

	return fileDeletionList
}

const isUnusedPostFile = async ({ supabase, logger, path }: IsUnusedFileParams) => {
	let isRight = false

	if (!path.startsWith('post')) throw new Error(`${path} isn't a post file.`)
	const url = `${API_URL}/storage/v1/object/public/global/${path}`

	let post: PostRecord | null = null
	const response = await supabase
		.from('post')
		.select()
		.eq('media_url', url)
	if (response && response.data && response.data.length > 0) post = response.data[0]

	if (response.error) logger.error(ErrorCodes.internal_server_error, response.error)
	else if (!post) isRight = true

	return isRight
}

export const getUnusedPostFiles = async ({ supabase, logger, folder }: GetUnusedFilesParams): Promise<string[]> => {
	if (!folder.startsWith('post')) throw new Error(`${folder} isn't a post folder.`)
	const fileDeletionList: string[] = []

	const files = await supabase.storage.from('global').list(folder)
	if (files && files.data && files.data.length > 0) {
		for(const file of files.data){
			if (isFile(file)) {
				const path = `${folder}/${file.name}`
				const isUnused = await isUnusedPostFile({ supabase, logger, path })
				if (isUnused) fileDeletionList.push(path)
			} else {
				const subFiles = await getUnusedPostFiles({ supabase, logger, folder: `${folder}/${file.name}` })
				fileDeletionList.push(...subFiles)
			}
		}
	}

	return fileDeletionList
}

type DeleteFilesParams = {
	supabase: SupabaseClient
	logger: Logger
	files: string[] // List of file paths
}

export const deleteFiles = async ({ supabase, logger, files }: DeleteFilesParams) => {
	const response = await supabase.storage.from('global').remove(files)
	if (response.error) logger.error(ErrorCodes.internal_server_error, response.error)
	if (response.data) {
		for (const file of response.data) {
			logger.debug(`🗑️ File ${file.name} has deleted.`)
		}
	}
}