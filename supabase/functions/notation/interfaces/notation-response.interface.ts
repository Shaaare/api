type RealPhoto = {
	p: number
	is: boolean
	reason: string
}

type Emotion = {
	e: string,
	p: number
}

type Keyword = {
	k: string,
	p: number
}

type Brand = {
	b: string,
	p: number
}

export interface INotationResponse {
	realPhoto: RealPhoto,
	isPresent: boolean,
	howManyPeople: number,
	isPositiveEmotion: boolean,
	emotions: Emotion[],
	keywords: Keyword[],
	brands: Brand[],
	shortDescription: string,
	longDescription: string,
	quality: number,
	exceptionality: number,
	overallScore: number
}