import { jsonrepair } from 'npm:jsonrepair@3.7.0'

export const jsonSafeParse = (data: string) => {
	try {
		return JSON.parse(data)
	} catch (parseError) {
		try {
			const repairedJson = jsonrepair(data)
			return JSON.parse(repairedJson)
		} catch (repairError) {
			throw new Error('Bad JSON format.')
		}
	}
}