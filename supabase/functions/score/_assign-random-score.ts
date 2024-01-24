/** @dev it's a placeholder function */
export const _assignRandomScoreAsync = (): Promise<number> => {
	return new Promise((resolve) => {
		const randomDelay = Math.floor(Math.random() * (7000 - 2000)) + 2000 // Entre 2000 et 7000
		const randomScore = Math.floor(Math.random() * 101) // Entre 0 et 100

		setTimeout(() => {
			resolve(randomScore)
		}, randomDelay)
	})
}
