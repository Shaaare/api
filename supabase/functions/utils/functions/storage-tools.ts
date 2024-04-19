import { FileObject } from 'npm:@supabase/storage-js@2.5.5'
import { PostgrestSingleResponse, SupabaseClient } from 'npm:@supabase/supabase-js@2.39.7'
import { Logger } from '../error/logger.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { UserRecord } from '../types/common-types.ts'
import { PostRecord } from '../types/common-types.ts'
import { BASE64_EXTENTION } from './image-optimizer.ts'
import { UINT8_EXTENTION } from './image-optimizer.ts'
import { ImageOptimizer } from './image-optimizer.ts'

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

const isBase64File = (value: string) => {
	return value.endsWith(BASE64_EXTENTION)
}

const isUint8ArrayFile = (value: string) => {
	return value.endsWith(UINT8_EXTENTION)
}

type IsUnusedFileParams = {
	supabase: SupabaseClient
	logger: Logger
	path: string
}

const isUnusedUserFile = async ({ supabase, logger, path }: IsUnusedFileParams) => {
	let isRight = false
	let isOriginalUrl = true

	if (!path.startsWith('user')) throw new Error(`${path} isn't a user file.`)
	let url = `${API_URL}/storage/v1/object/public/global/${path}`

	if (isBase64File(path)) {
		url = url.replace(BASE64_EXTENTION, '')
		isOriginalUrl = false
	}	else if (isUint8ArrayFile(path)) {
		url = url.replace(UINT8_EXTENTION, '')
		isOriginalUrl = false
	}

	/** Get user */
	let user: UserRecord | null = null
	let response: PostgrestSingleResponse<UserRecord[]> | null = null

	/** Get user from original url */
	if (isOriginalUrl) {
		response = await supabase
			.from('user')
			.select()
			.or(`profile_pic.eq.${url}`)
			.or(`profile_pic_original.eq.${url}`)
		if (response && response.data && response.data.length > 0) user = response.data[0]
	}

	/** Get user from base64/uint8 url */
	else {
		response = await supabase
			.from('user')
			.select()
			.or(`profile_pic.ilike.${url}%`)
			.or(`profile_pic_original.ilike.${url}%`)
		if (response && response.data && response.data.length > 0) user = response.data[0]
	}

	/** When database error */
	if (response.error) logger.error(ErrorCodes.internal_server_error, response.error)

	/** File is unused */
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
	let isOriginalUrl = true

	if (!path.startsWith('post')) throw new Error(`${path} isn't a post file.`)
	let url: string = `${API_URL}/storage/v1/object/public/global/${path}`

	if (isBase64File(path)) {
		url = url.replace(BASE64_EXTENTION, '')
		isOriginalUrl = false
	}	else if (isUint8ArrayFile(path)) {
		url = url.replace(UINT8_EXTENTION, '')
		isOriginalUrl = false
	}

	/** Get post */
	let post: PostRecord | null = null
	let response: PostgrestSingleResponse<PostRecord[]> | null = null

	/** Get post from original url */
	if (isOriginalUrl) {
		response = await supabase
			.from('post')
			.select()
			.eq('media_url', url)
		if (response && response.data && response.data.length > 0) post = response.data[0]
	}

	/** Get post from base64/uint8 url */
	else {
		response = await supabase
			.from('post')
			.select()
			.ilike('media_url', `${url}%`)
		if (response && response.data && response.data.length > 0) post = response.data[0]
	}

	/** When database error */
	if (response && response.error) logger.error(ErrorCodes.internal_server_error, response.error)

	/** File is unused */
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