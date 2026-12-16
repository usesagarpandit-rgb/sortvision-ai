import { ArrowLeft, ArrowRight, Download, Search, Trash2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { api, query } from '../api'
import { MagneticButton, MagneticLink, Skeleton } from '../components/GlassUI'
import { usePreferences } from '../context/PreferencesContext'
import type { Category } from '../types'
import { Empty, errorText, Heading, milliseconds, Notice, Panel, percent, timestamp, title, useResource } from '../ui'
import { PredictionView } from './Classifier'

export function History({
  categories,
  id,
  revision,
  onChange,
}: {
  categories: Category[]
  id?: string
  revision: number
  onChange: () => void
}) {
  const { pushToast } = usePreferences()
  const [filters, setFilters] = useState({
    search: '',
    category: '',
    status: '',
    start: '',
    end: '',
    min_confidence: '',
    max_confidence: '',
  })
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const filterQuery = query(filters)
  const resource = useResource(() => api.history(query({ ...filters, page })), `${page}:${filterQuery}:${revision}`)
  const detail = useResource(() => (id ? api.detail(id) : Promise.resolve(null)), `${id}:${revision}`)
  const pages = Math.max(1, Math.ceil((resource.data?.total ?? 0) / 12))

  function updateFilter(key: keyof typeof filters, value: string) {
    setFilters(previous => ({ ...previous, [key]: value }))
    setPage(1)
  }

  async function remove() {
    if (!confirm || busy) return
    setBusy(true)
    setError('')
    try {
      const deletingAll = confirm === 'all'
      if (deletingAll) await api.clear()
      else await api.remove(confirm)
      if (confirm === id || deletingAll) window.location.hash = 'history'
      setConfirm(null)
      setPage(1)
      onChange()
      pushToast({
        title: deletingAll ? 'History cleared' : 'Record deleted',
        description: deletingAll ? 'All stored records and images were removed.' : 'Classification record removed.',
        tone: 'cyan',
      })
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Heading
        eyebrow="Audit trail"
        title="Classification History"
        description="Review stored images, routing decisions, corrections, and completed sorting cycles."
        action={
          <MagneticLink href={`/api/export/csv?${filterQuery}`} variant="primary">
            <Download size={16} /> Export CSV
          </MagneticLink>
        }
      />

      {(error || resource.error || detail.error) && <Notice>{error || resource.error || detail.error}</Notice>}

      <AnimatePresence>
        {id && !detail.error && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            <Panel
              title="Record details"
              description={detail.data?.original_filename || 'Loading classification…'}
              action={
                <a href="#history" className="sv-icon-btn" aria-label="Close record details">
                  <X size={18} />
                </a>
              }
            >
              {detail.data ? (
                <div className="record-detail">
                  <div>
                    <img src={detail.data.image_url} alt={detail.data.original_filename} />
                    <div className="record-meta">
                      <span>{timestamp(detail.data.timestamp)}</span>
                      <span>Source · {title(detail.data.source)}</span>
                      <span>Model · {detail.data.model_version}</span>
                      <span>Sorting · {title(detail.data.sorting_status)}</span>
                      {detail.data.completed_at && <span>Completed · {timestamp(detail.data.completed_at)}</span>}
                      {detail.data.corrected_category && <span>Corrected to {title(detail.data.corrected_category)}</span>}
                    </div>
                  </div>
                  <PredictionView record={detail.data} categories={categories} />
                </div>
              ) : (
                <div style={{ padding: 22, display: 'grid', gap: 10 }}>
                  <Skeleton height={160} />
                </div>
              )}
            </Panel>
          </motion.div>
        )}
      </AnimatePresence>

      <Panel
        title="Classification records"
        description={resource.loading ? 'Loading records…' : `${resource.data?.total ?? 0} matching records`}
        action={
          <MagneticButton disabled={busy} variant="danger" size="sm" onClick={() => setConfirm('all')}>
            <Trash2 size={15} /> Clear history
          </MagneticButton>
        }
      >
        <div className="filters">
          <label className="field search-field">
            Filename{' '}
            <span>
              <Search size={16} />
              <input
                type="search"
                placeholder="Search files"
                value={filters.search}
                onChange={event => updateFilter('search', event.target.value)}
              />
            </span>
          </label>
          <label className="field">
            Category
            <select value={filters.category} onChange={event => updateFilter('category', event.target.value)}>
              <option value="">All categories</option>
              {categories.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Sorting status
            <select value={filters.status} onChange={event => updateFilter('status', event.target.value)}>
              <option value="">All statuses</option>
              {['pending', 'sorting', 'completed'].map(item => (
                <option key={item} value={item}>
                  {title(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Start date
            <input type="date" value={filters.start} onChange={event => updateFilter('start', event.target.value)} />
          </label>
          <label className="field">
            End date
            <input type="date" value={filters.end} onChange={event => updateFilter('end', event.target.value)} />
          </label>
          <label className="field">
            Min confidence
            <input
              type="number"
              placeholder="0%"
              min="0"
              max="100"
              value={filters.min_confidence === '' ? '' : Number(filters.min_confidence) * 100}
              onChange={event =>
                updateFilter('min_confidence', event.target.value === '' ? '' : String(Number(event.target.value) / 100))
              }
            />
          </label>
          <label className="field">
            Max confidence
            <input
              type="number"
              placeholder="100%"
              min="0"
              max="100"
              value={filters.max_confidence === '' ? '' : Number(filters.max_confidence) * 100}
              onChange={event =>
                updateFilter('max_confidence', event.target.value === '' ? '' : String(Number(event.target.value) / 100))
              }
            />
          </label>
        </div>

        {resource.loading && !resource.data ? (
          <div style={{ padding: '0 22px 22px', display: 'grid', gap: 10 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
            <Skeleton height={44} />
          </div>
        ) : resource.data?.items.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Image</th>
                  <th>Prediction</th>
                  <th>Confidence</th>
                  <th>Destination</th>
                  <th>Inference</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {resource.data.items.map(row => (
                  <tr key={row.id}>
                    <td>
                      <a className="table-image" href={`#history/${row.id}`}>
                        <img src={row.image_url} alt="" />
                        <span>
                          <strong>{row.original_filename}</strong>
                          <small>{timestamp(row.timestamp)}</small>
                        </span>
                      </a>
                    </td>
                    <td>
                      {title(row.predicted_category)}
                      {row.corrected_category && <small>Corrected to {title(row.corrected_category)}</small>}
                    </td>
                    <td>
                      <span className="confidence-label">{percent(row.confidence)}</span>
                    </td>
                    <td>{categories.find(item => item.id === row.destination)?.bin || title(row.destination)}</td>
                    <td>{milliseconds(row.inference_ms)}</td>
                    <td>
                      <span className="count-label">{title(row.sorting_status)}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="sv-icon-btn danger"
                        aria-label={`Delete ${row.original_filename}`}
                        onClick={() => setConfirm(row.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty name={resource.loading ? 'Loading records…' : 'No matching classifications'}>
            New classifications are recorded automatically.
          </Empty>
        )}

        <div className="panel-footer pagination">
          <button
            type="button"
            className="sv-icon-btn"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            aria-label="Previous page"
          >
            <ArrowLeft size={16} />
          </button>
          <span className="tabular">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            className="sv-icon-btn"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
            aria-label="Next page"
          >
            <ArrowRight size={16} />
          </button>
        </div>
      </Panel>

      <AnimatePresence>
        {confirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="dialog-backdrop"
          >
            <motion.section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-title"
              className="dialog"
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <h2 id="delete-title">{confirm === 'all' ? 'Clear all classification history?' : 'Delete this classification?'}</h2>
              <p>Stored images and the corresponding sorting counts will be removed permanently.</p>
              <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                <MagneticButton variant="secondary" autoFocus onClick={() => setConfirm(null)} disabled={busy}>
                  Cancel
                </MagneticButton>
                <MagneticButton variant="danger" onClick={() => void remove()} disabled={busy}>
                  <Trash2 size={16} /> {busy ? 'Deleting…' : 'Delete'}
                </MagneticButton>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
