export type Material = 'cardboard' | 'glass' | 'metal' | 'paper' | 'plastic' | 'organic' | 'unknown'
export type Source = 'upload' | 'webcam' | 'sample'
export type SortStatus = 'pending' | 'sorting' | 'completed'

export interface Category {
  id: Material
  name: string
  bin: string
  bin_id: string
  color: string
  icon: string
  description: string
  guidance: string
  position: [number, number, number]
  action: string
  count?: number
}
export interface Prediction { category: Material; confidence: number }
export interface Classification {
  id: string
  timestamp: string
  image_url: string
  original_filename: string
  source: Source
  predicted_category: Material
  confidence: number
  top_predictions: Prediction[]
  destination: Material
  inference_ms: number
  model_version: string
  sorting_status: SortStatus
  manual_review: boolean
  corrected_category: Material | null
  completed_at: string | null
}
export interface HistoryPage { items: Classification[]; total: number; page: number; limit: number }
export interface Metadata {
  version: string
  architecture: string
  classes: Material[]
  dataset: string
  counts: Record<string, number>
  training_epochs: number
  threshold: number
  history: { epoch: number; train_accuracy: number; validation_accuracy: number; train_loss: number; validation_loss: number }[]
}
export interface ModelStatus { available: boolean; metadata: Metadata | null; threshold: number; message: string | null }
export interface Evaluation extends Metadata {
  accuracy: number
  macro_f1: number
  weighted_f1: number
  average_inference_ms: number
  model_bytes: number
  evaluation_device: string
  per_class: Record<string, { precision: number; recall: number; 'f1-score': number; support: number }>
  validation_threshold_analysis: { threshold: number; routed: number; coverage: number; routed_accuracy: number | null }[]
  examples: { path: string; actual: Material; category: Material; confidence: number; correct: boolean }[]
}
export interface Metrics { status: 'available' | 'pending'; metrics: Evaluation | null }
export interface Analytics {
  total: number
  automatic: number
  manual: number
  manual_rate: number
  corrections: number
  average_confidence: number | null
  average_inference_ms: number | null
  most_common: Material | null
  categories: { category: Material; count: number; sorted: number; average_confidence: number | null }[]
  activity: { date: string; count: number; inference_ms: number }[]
}
export interface Sample { id: string; label: Material; image_url: string; source: string }
