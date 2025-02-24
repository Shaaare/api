export const verifyTable = (table: string): boolean => {
	return table === 'post' || table === 'user' || table === 'kyc'
}
