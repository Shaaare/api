import { Json } from '../../utils/database/types/database.types.ts'

export enum AIRequestType {
  analysis = 'analysis',
  scoring = 'scoring',
}

export interface IAnalysisRequest {
  media_url: string
  table: string
  type: AIRequestType.analysis
  user_id: number
}

export interface IScoringRequest {
  analysisResponse: Json
  table: string
  type: AIRequestType.scoring
}