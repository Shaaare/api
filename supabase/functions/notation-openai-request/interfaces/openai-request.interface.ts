import { Json } from '../../utils/database/types/database.types.ts'

export enum AIRequestType {
  analysis = 'analysis',
  scoring = 'scoring',
  scoring_dynamic_prompt = 'scoring_dynamic_prompt'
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

export interface IScoringDynamicPromptRequest {
  media_url: string
  table: string
  type: AIRequestType.scoring_dynamic_prompt
  post_id: number
  prompt_id: number
}