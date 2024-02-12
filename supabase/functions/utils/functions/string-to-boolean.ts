export const stringToBoolean = (str: string | undefined): boolean | undefined => {
	let value: boolean | undefined = undefined
	if (str?.toLowerCase() === 'true') value = true
	if (str?.toLowerCase() === 'false') value = false
	return value
}