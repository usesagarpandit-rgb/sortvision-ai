import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Download,
  FileImage,
  ImagePlus,
  LoaderCircle,
  ScanLine,
  Sparkles,
  Trash2,
  UploadCloud,
  VideoOff,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { api, downloadRecord } from '../api'
import { CircularProgress, MagneticButton } from '../components/GlassUI'
import { usePreferences } from '../context/PreferencesContext'
import type { Category, Classification, Material, ModelStatus, Sample, Source } from '../types'
import { Empty, errorText, Heading, MaterialIcon, milliseconds, Notice, Panel, percent, title, useResource } from '../ui'

const MAX_SIZE = 10 * 1024 * 1024

export function PredictionView({ record, categories }: { record: Classification; categories: Category[] }) {
  const destination = categories.find(item => item.id === record.destination)
  const predicted = categories.find(item => item.id === record.predicted_category)

  return (
    <motion.div
      className="prediction"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="prediction-heading">
        <CircularProgress value={record.confidence} size={74} stroke={7} label={percent(record.confidence)} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <MaterialIcon category={predicted} />
            <div>
              <small>Model prediction</small>
              <h3>{title(record.predicted_category)}</h3>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--emerald)' }}>
            <CheckCircle2 size={13} />
            <span>Classification complete · {milliseconds(record.inference_ms)}</span>
          </div>
        </div>
      </div>

      {record.manual_review && (
        <Notice>Below the routing threshold. Review this item and confirm the category.</Notice>
      )}

      <div className="probabilities">
        {record.top_predictions.map((item, idx) => (
          <div key={item.category}>
            <div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: categories.find(c => c.id === item.category)?.color || 'var(--emerald)',
                  }}
                />
                {title(item.category)}
              </span>
              <strong>{percent(item.confidence)}</strong>
            </div>
            <div className="meter">
              <motion.i
                initial={{ width: 0 }}
                animate={{ width: `${item.confidence * 100}%` }}
                transition={{ duration: 0.45, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="destination">
        <MaterialIcon category={destination} />
        <div>
          <small>Assigned destination</small>
          <strong>{destination?.bin || title(record.destination)}</strong>
          {destination && <span style={{ display: 'block', fontSize: 11, color: 'var(--text-secondary)' }}>{destination.bin_id}</span>}
        </div>
        <span>{milliseconds(record.inference_ms)}</span>
      </div>

      {destination && <p className="guidance">{destination.guidance}</p>}
    </motion.div>
  )
}

export function ClassifierPage({
  categories,
  status,
  onQueue,
  onChange,
}: {
  categories: Category[]
  status?: ModelStatus
  onQueue: (record: Classification) => void
  onChange: () => void
}) {
  const { pushToast, reducedMotion } = usePreferences()
  const [file, setFile] = useState<File>()
  const [source, setSource] = useState<Source>('upload')
  const [record, setRecord] = useState<Classification>()
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [preview, setPreview] = useState('')
  const [tab, setTab] = useState<Source>('upload')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [cameraActive, setCameraActive] = useState(false)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const input = useRef<HTMLInputElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | undefined>(undefined)
  const cameraToken = useRef(0)
  const locked = useRef(false)
  const { data: samples } = useResource(api.samples)

  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function stopCamera() {
    cameraToken.current += 1
    stream.current?.getTracks().forEach(track => track.stop())
    stream.current = undefined
    setCameraActive(false)
  }

  useEffect(
    () => () => {
      cameraToken.current += 1
      stream.current?.getTracks().forEach(track => track.stop())
    },
    [],
  )

  function selectFile(value: File, inputSource: Source) {
    if (locked.current) return
    setError('')
    if (value.size > MAX_SIZE) {
      setError('Choose an image no larger than 10 MB.')
      return
    }
    setFile(value)
    setSource(inputSource)
    setRecord(undefined)
    setRequestId(crypto.randomUUID())
  }

  function clear() {
    stopCamera()
    setFile(undefined)
    setRecord(undefined)
    setError('')
    setTab('upload')
    if (input.current) input.current.value = ''
  }

  async function activateCamera(deviceId?: string) {
    stopCamera()
    setError('')
    const token = cameraToken.current
    try {
      if (!navigator.mediaDevices) throw new Error('Webcam access requires a supported browser on localhost or HTTPS.')
      const media = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : true,
        audio: false,
      })
      if (token !== cameraToken.current || !video.current) {
        media.getTracks().forEach(track => track.stop())
        return
      }
      stream.current = media
      video.current.srcObject = media
      setCameraActive(true)
      setDevices((await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput'))
    } catch (reason) {
      if (token !== cameraToken.current) return
      setError(
        reason instanceof DOMException && reason.name === 'NotAllowedError'
          ? 'Camera access was denied. Allow it in your browser or upload an image.'
          : reason instanceof DOMException && reason.name === 'NotFoundError'
            ? 'No camera was found.'
            : errorText(reason),
      )
    }
  }

  function capture() {
    const frame = video.current
    if (!frame?.videoWidth) {
      setError('Wait for the camera preview to become available.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = frame.videoWidth
    canvas.height = frame.videoHeight
    canvas.getContext('2d')?.drawImage(frame, 0, 0)
    canvas.toBlob(
      blob => {
        if (!blob) return
        selectFile(new File([blob], 'webcam-capture.jpg', { type: 'image/jpeg' }), 'webcam')
        stopCamera()
      },
      'image/jpeg',
      0.92,
    )
  }

  async function selectSample(sample: Sample) {
    try {
      const response = await fetch(sample.image_url)
      if (!response.ok) throw new Error('The sample image is unavailable.')
      const blob = await response.blob()
      selectFile(
        new File([blob], `realwaste-${sample.label}.${blob.type.split('/')[1] || 'jpg'}`, { type: blob.type }),
        'sample',
      )
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  async function classify() {
    if (!file || locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    const form = new FormData()
    form.append('file', file)
    form.append('source', source)
    form.append('request_id', requestId)
    try {
      const result = await api.classify(form)
      setRecord(result)
      onChange()
      pushToast({
        title: `Predicted: ${title(result.predicted_category)}`,
        description: `${percent(result.confidence)} confidence · assigned to ${title(result.destination)}`,
        tone: result.manual_review ? 'amber' : 'emerald',
      })
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  async function correct(category: Material) {
    if (!record || locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    try {
      const updated = await api.correct(record.id, category)
      setRecord(updated)
      onChange()
      pushToast({
        title: 'Category corrected',
        description: `Destination updated to ${title(category)}.`,
        tone: 'cyan',
      })
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  function drop(event: DragEvent) {
    event.preventDefault()
    setDrag(false)
    if (event.dataTransfer.files[0]) selectFile(event.dataTransfer.files[0], 'upload')
  }

  return (
    <>
      <Heading
        eyebrow="Image inference"
        title="AI Classifier"
        description="Classify a waste image through MobileNetV3 vision and assign it to a robotic sorting bin."
      />
      {status && !status.available && <Notice>Trained model unavailable. {status.message}</Notice>}
      {error && <Notice>{error}</Notice>}

      <div className="two-column workspace-grid">
        <Panel title="Input image" description="Choose a clear image of one waste item.">
          <div className="tab-list" role="group" aria-label="Image source">
            {(
              [
                ['upload', 'Upload', UploadCloud],
                ['webcam', 'Webcam', Camera],
                ['sample', 'Samples', ImagePlus],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                disabled={busy}
                className={tab === value ? 'selected' : ''}
                onClick={() => {
                  stopCamera()
                  setTab(value)
                  setError('')
                }}
              >
                {tab === value && (
                  <motion.span
                    layoutId="classifier-source-tab"
                    className="tab-pill-bg"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  />
                )}
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>

          <input
            ref={input}
            type="file"
            aria-label="Select waste image"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={event => {
              const value = event.target.files?.[0]
              if (value) selectFile(value, 'upload')
              event.target.value = ''
            }}
          />

          <div className="input-content">
            {tab === 'upload' &&
              (!preview ? (
                <button
                  type="button"
                  className={`dropzone ${drag ? 'dragging' : ''}`}
                  onClick={() => input.current?.click()}
                  onDragOver={event => {
                    event.preventDefault()
                    setDrag(true)
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={drop}
                >
                  <motion.span
                    className="empty-icon"
                    animate={reducedMotion ? undefined : { y: [0, -5, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <UploadCloud size={26} />
                  </motion.span>
                  <strong>Drop an image here</strong>
                  <span>or browse local files</span>
                  <small>JPEG, PNG or WebP · up to 10 MB</small>
                </button>
              ) : (
                <motion.div
                  className="input-preview"
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                >
                  <img src={preview} alt="Selected waste image" />
                  <span className="reticle-bracket reticle-tl" />
                  <span className="reticle-bracket reticle-tr" />
                  <span className="reticle-bracket reticle-bl" />
                  <span className="reticle-bracket reticle-br" />
                  {busy && (
                    <>
                      <motion.div
                        className="scan-overlay-beam"
                        animate={{ top: ['6%', '92%', '6%'] }}
                        transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
                      />
                      <span className="scan-overlay-hud">ANALYZING IMAGE TENSOR…</span>
                    </>
                  )}
                </motion.div>
              ))}

            {tab === 'webcam' && (
              <>
                <div className={`camera-frame ${cameraActive ? 'active' : ''}`}>
                  <video ref={video} autoPlay playsInline muted aria-label="Live camera preview" />
                  {!cameraActive && <Empty name="Camera is off">Enable the camera to take a still image.</Empty>}
                </div>
                <div className="row-actions">
                  {cameraActive ? (
                    <>
                      <MagneticButton variant="secondary" size="sm" onClick={capture}>
                        <Camera size={16} /> Capture image
                      </MagneticButton>
                      <MagneticButton variant="ghost" size="sm" onClick={stopCamera}>
                        <VideoOff size={16} /> Stop
                      </MagneticButton>
                    </>
                  ) : (
                    <MagneticButton variant="secondary" size="sm" onClick={() => void activateCamera()}>
                      <Camera size={16} /> Enable camera
                    </MagneticButton>
                  )}
                  {cameraActive && devices.length > 1 && (
                    <select aria-label="Switch camera" onChange={event => void activateCamera(event.target.value)}>
                      {devices.map((device, index) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Camera ${index + 1}`}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </>
            )}

            {tab === 'sample' &&
              (samples?.length ? (
                <div className="sample-grid">
                  {samples.map(sample => (
                    <button
                      type="button"
                      disabled={busy}
                      className="sample"
                      key={sample.id}
                      onClick={() => void selectSample(sample)}
                    >
                      <img src={sample.image_url} alt="" />
                      <span>{title(sample.label)}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <Empty name="No local samples">Prepare RealWaste to generate labelled samples from the held-out split.</Empty>
              ))}

            {tab !== 'upload' && preview && (
              <div className="input-preview small">
                <img src={preview} alt="Selected waste image" />
                <span className="reticle-bracket reticle-tl" />
                <span className="reticle-bracket reticle-tr" />
                <span className="reticle-bracket reticle-bl" />
                <span className="reticle-bracket reticle-br" />
                {busy && (
                  <>
                    <motion.div
                      className="scan-overlay-beam"
                      animate={{ top: ['6%', '92%', '6%'] }}
                      transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
                    />
                    <span className="scan-overlay-hud">ANALYZING IMAGE TENSOR…</span>
                  </>
                )}
              </div>
            )}

            {file && (
              <div className="file-info">
                <FileImage size={17} />
                <strong>{file.name}</strong>
                <span>{(file.size / 1024).toFixed(1)} KB</span>
              </div>
            )}
          </div>

          <div className="panel-footer row-actions">
            <MagneticButton
              variant="primary"
              disabled={!file || busy || !!record || !status?.available}
              onClick={() => void classify()}
            >
              {busy ? <LoaderCircle className="spin" size={17} /> : <ScanLine size={17} />}
              {busy ? 'Working…' : 'Classify'}
            </MagneticButton>
            {file && (
              <MagneticButton variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
                Upload another
              </MagneticButton>
            )}
            {file && (
              <MagneticButton variant="ghost" disabled={busy} onClick={clear}>
                <Trash2 size={16} /> Clear
              </MagneticButton>
            )}
          </div>
        </Panel>

        <Panel title="Classification result" description="Model confidence, candidate categories, and bin assignment.">
          {record ? (
            <>
              <PredictionView record={record} categories={categories} />
              <p className="panel-note">Softmax confidence is a model score. An unseen item can still receive a high score.</p>
              <div className="panel-footer result-actions">
                <label className="field">
                  Correct prediction
                  <select
                    disabled={busy || record.sorting_status !== 'pending'}
                    value={record.corrected_category || ''}
                    onChange={event => void correct(event.target.value as Material)}
                  >
                    <option value="" disabled>
                      Choose category
                    </option>
                    {categories.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="row-actions">
                  <MagneticButton variant="primary" disabled={busy} onClick={() => onQueue(record)}>
                    Send to robot <ArrowRight size={16} />
                  </MagneticButton>
                  <MagneticButton variant="secondary" onClick={() => downloadRecord(record)}>
                    <Download size={16} /> Download result
                  </MagneticButton>
                </div>
              </div>
            </>
          ) : busy ? (
            <Empty name="Running neural inference…">
              <Sparkles size={16} style={{ color: 'var(--emerald)' }} /> Computing top material predictions on CPU.
            </Empty>
          ) : (
            <Empty name="Awaiting classification">Select an image and start classification to see the result here.</Empty>
          )}
        </Panel>
      </div>
    </>
  )
}
