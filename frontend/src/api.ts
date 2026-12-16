import type { Analytics, Category, Classification, HistoryPage, Material, Metrics, ModelStatus, Sample } from './types'

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(typeof body?.detail === 'string' ? body.detail : `Request failed (${response.status}).`)
  }
  return response.status === 204 ? undefined as T : response.json()
}

const json = (method: string, body: unknown) => ({
  method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
})

export const api = {
  status: () => request<ModelStatus>('/model/status'),
  metrics: () => request<Metrics>('/model/metrics'),
  categories: () => request<Category[]>('/categories'),
  bins: () => request<Category[]>('/bins'),
  analytics: (query = '') => request<Analytics>(`/analytics?${query}`),
  history: (query = '') => request<HistoryPage>(`/history?${query}`),
  detail: (id: string) => request<Classification>(`/history/${id}`),
  samples: () => request<Sample[]>('/samples'),
  classify: (form: FormData) => request<Classification>('/classify', { method: 'POST', body: form }),
  correct: (id: string, category: Material) => request<Classification>(`/history/${id}/correction`, json('PATCH', { category })),
  remove: (id: string) => request<void>(`/history/${id}`, { method: 'DELETE' }),
  clear: () => request<void>('/history', json('DELETE', { confirm: true })),
  start: (id: string) => request<Classification>(`/sorting/${id}/start`, { method: 'POST' }),
  complete: (id: string) => request<Classification>(`/sorting/${id}/complete`, { method: 'POST' }),
}

export function query(values: Record<string, string | number>): string {
  return new URLSearchParams(Object.entries(values).filter(([, value]) => value !== '').map(
    ([key, value]) => [key, String(value)],
  )).toString()
}

export function downloadRecord(record: Classification) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }))
  link.href = url
  link.download = `sortvision-${record.id}.json`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
