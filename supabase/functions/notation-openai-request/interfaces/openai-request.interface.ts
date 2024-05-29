import { Json } from '../../utils/database/types/database.types.ts'

export interface IAnalysisRequest {
  media_url: string
  table: string
  type: 'analysis'
  user_id: number
}

export interface IScoringRequest {
  analysisResponse: Json
  table: string
  type: 'scoring'
}