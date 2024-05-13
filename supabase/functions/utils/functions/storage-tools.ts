import { FileObject } from 'npm:@supabase/storage-js@2.5.5'
import { PostgrestSingleResponse, SupabaseClient } from 'npm:@supabase/supabase-js@2.43.1'
import { Logger } from '../error/logger.ts'
import { ErrorCodes } from '../error/codes.error.ts'
import { UserRecord } from '../types/common-types.ts'
import { PostRecord } from '../types/common-types.ts'
import { BASE64_EXTENSION } from './image-optimizer.ts'
import { UINT8_EXTENSION } from './image-optimizer.ts'

export const isFile = (data: FileObject) => {
	let isRight = false

	/** If ID exist, it's a file */
	if (data.id && data.id !== '') isRight = true

	return isRight
}

export const isFolder = (data: FileObject) => {
	return !isFile(data)
}

type FolderListParams = {
	path: string
	supabase: SupabaseClient
	limit?: number
	offset?: number
}

export const folderList = async ({ path, supabase, limit = 100, offset = 0 }: FolderListParams) => {
	const folders: string[] = []
	const { data } = await supabase
		.storage
		.from('global')
		.list(path, {
			limit,
			offset,
			sortBy: { column: 'name', order: 'asc' },
		})
	if (data) {
		for (const folder of data) {
			if (isFolder(folder)) folders.push(folder.name)
		}
	}

	if (data && data.length > 0) {
		const subFolders = await folderList({ path, supabase, limit, offset: offset + limit })
		folders.push(...subFolders)
	}

	return folders
}

type FileListParams = {
	path: string
	supabase: SupabaseClient
	limit?: number
	offset?: number
}

export const fileList = async ({ path, supabase, limit = 100, offset = 0 }: FileListParams): Promise<string[]> => {
	const files: string[] = []
	const { data } = await supabase
		.storage
		.from('global')
		.list(path, {
			limit,
			offset,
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

	if (data && data.length > 0) {
		const otherFiles = await fileList({ path, supabase, limit, offset: offset + limit })
		files.push(...otherFiles)
	}
	return files
}

const isBase64File = (value: string) => {
	return value.endsWith(BASE64_EXTENSION)
}

const isUint8ArrayFile = (value: string) => {
	return value.endsWith(UINT8_EXTENSION)
}

const isMetadataFile = (value: string) => {
	let isRight = false
	if (
		!isBase64File(value) &&
		!isUint8ArrayFile(value) &&
		value.endsWith('.txt')
	) isRight = true
	return isRight
}

type IsUnusedFileParams = {
	supabase: SupabaseClient
	logger: Logger
	path: string
}

const isUnusedUserFile = async ({ supabase, logger, path }: IsUnusedFileParams) => {
	let isRight = false
	let isOriginalUrl = true

	/** Original URL */
	if (!path.startsWith('user')) throw new Error(`${path} isn't a user file.`)
	let partialUrl = `/storage/v1/object/public/global/${path}`

	/** Base64 URL */
	if (isBase64File(path)) {
		partialUrl = partialUrl.replace(BASE64_EXTENSION, '')
		isOriginalUrl = false
	}

	/** Uint8Array URL */
	else if (isUint8ArrayFile(path)) {
		partialUrl = partialUrl.replace(UINT8_EXTENSION, '')
		isOriginalUrl = false
	}

	/** Metadata URL */
	else if (isMetadataFile(path)) {
		partialUrl = partialUrl.replace('.txt', '')
		isOriginalUrl = false
	}

	/** Get user */
	let user: UserRecord | null = null
	let response: PostgrestSingleResponse<UserRecord[]> | null = null

	/** Get user from original url */
	if (isOriginalUrl) {
		/** on profile_pic */
		response = await supabase
			.from('user')
			.select()
			.like('profile_pic', `%${partialUrl}`)
		if (response && response.data && response.data.length > 0) {
			user = response.data[0]
		} else {
			/** on profile_pic_original */
			response = await supabase
				.from('user')
				.select()
				.like('profile_pic_original', `%${partialUrl}`)
			if (response && response.data && response.data.length > 0) {
				user = response.data[0]
			}
		}
	}

	/** Get user from base64/uint8 url */
	else {
		/** on profile_pic */
		response = await supabase
			.from('user')
			.select()
			.like('profile_pic', `%${partialUrl}%`)
		if (response && response.data && response.data.length > 0) {
			user = response.data[0]
		}	else {
			/** on profile_pic_original */
			response = await supabase
				.from('user')
				.select()
				.like('profile_pic_original', `%${partialUrl}%`)
			if (response && response.data && response.data.length > 0) {
				user = response.data[0]
			}
		}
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
  path: string
}

export const getUnusedUserFiles = async ({ supabase, logger, path }: GetUnusedFilesParams): Promise<string[]> => {
	if (!path.startsWith('user')) throw new Error(`${path} isn't a user folder.`)
	const fileDeletionList: string[] = []

	const files = await fileList({ path, supabase })
	if (files && files.length > 0) {
		for(const file of files){
			const isUnused = await isUnusedUserFile({ supabase, logger, path: file })
			if (isUnused) fileDeletionList.push(file)
		}
	}

	return fileDeletionList
}

const isUnusedPostFile = async ({ supabase, logger, path }: IsUnusedFileParams) => {
	let isRight = false
	let isOriginalUrl = true

	/** Original URL */
	if (!path.startsWith('post')) throw new Error(`${path} isn't a post file.`)
	let partialUrl: string = `/storage/v1/object/public/global/${path}`

	/** Base64 URL */
	if (isBase64File(path)) {
		partialUrl = partialUrl.replace(BASE64_EXTENSION, '')
		isOriginalUrl = false
	}

	/** Uint8Array URL */
	else if (isUint8ArrayFile(path)) {
		partialUrl = partialUrl.replace(UINT8_EXTENSION, '')
		isOriginalUrl = false
	}

	/** Metadata URL */
	else if (isMetadataFile(path)) {
		partialUrl = partialUrl.replace('.txt', '')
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
			.like('media_url', `%${partialUrl}`)
		if (response && response.data && response.data.length > 0) post = response.data[0]
	}

	/** Get post from base64/uint8 url */
	else {
		response = await supabase
			.from('post')
			.select()
			.like('media_url', `%${partialUrl}%`)
		if (response && response.data && response.data.length > 0) post = response.data[0]
	}

	/** When database error */
	if (response && response.error) logger.error(ErrorCodes.internal_server_error, response.error)

	/** File is unused */
	else if (!post) isRight = true

	return isRight
}

export const getUnusedPostFiles = async ({ supabase, logger, path }: GetUnusedFilesParams): Promise<string[]> => {
	if (!path.startsWith('post')) throw new Error(`${path} isn't a post folder.`)
	const fileDeletionList: string[] = []

	const files = await fileList({ path, supabase })
	if (files && files.length > 0) {
		for(const file of files){
			const isUnused = await isUnusedPostFile({ supabase, logger, path: file })
			if (isUnused) fileDeletionList.push(file)
		}
	}

	return fileDeletionList
}

type DeleteFilesParams = {
	supabase: SupabaseClient
	logger: Logger
	files: string[] // List of file paths
}

export const deleteFiles = async ({ supabase, logger, files }: DeleteFilesParams): Promise<number> => {
	let deleted = 0
	const response = await supabase.storage.from('global').remove(files)
	if (response.error) logger.error(ErrorCodes.internal_server_error, response.error)
	if (response.data) {
		deleted = response.data.length
		for (const file of response.data) {
			logger.debug(`🗑️ File ${file.name} has been deleted.`)
		}
	}
	return deleted
}
