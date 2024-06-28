import { VectorRecord } from '../types/common-types.ts'

type CompareVectorsParams = { vectors: VectorRecord[], newVectors: number[][] }

export const compareAndExtractSameVectors = ({ vectors, newVectors }: CompareVectorsParams) => {
	const result: VectorRecord[] = []
	if (vectors && vectors.length > 0) {
		for (let i = 0; i < vectors.length; i++) {
			const vector = vectors[i]
			for (const newVector of newVectors) {
				if (vector.vector === JSON.stringify(newVector)) {
					result.push(vector)
				}
			}
		}
	}
	return result
}