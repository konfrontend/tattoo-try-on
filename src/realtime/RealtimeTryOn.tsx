// PROTOTYPE (GEM-431). Throwaway UI around the realtime forearm engine.
import { useEffect, useRef, useState } from 'react'
import { LIMBS, startEngine } from './engine'
import type { Engine, LimbName, Params, Stats } from './engine'

const DEFAULTS: Params = {
  tracker: 'pose',
  limb: 'forearm R',
  followTwist: false,
  size: 0.25,
  offset: 0.3,
  twist: 0,
  radius: 1,
  debug: true,
}

const SLIDERS: { key: keyof Params; label: string; min: number; max: number; step: number }[] = [
  { key: 'size', label: 'size', min: 0.05, max: 0.8, step: 0.01 },
  { key: 'offset', label: 'offset', min: 0, max: 1, step: 0.01 },
  { key: 'twist', label: 'twist', min: -180, max: 180, step: 1 },
  { key: 'radius', label: 'radius', min: 0.6, max: 1.8, step: 0.05 },
]

const TOGGLES = ['followTwist', 'debug'] as const

export function RealtimeTryOn() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const engineRef = useRef<Engine>(null)
  const [params, setParams] = useState(DEFAULTS)
  const paramsRef = useRef(params)
  const [status, setStatus] = useState<'idle' | 'starting' | 'running'>('idle')
  const [error, setError] = useState('')
  const [stats, setStats] = useState<Stats>()
  const [shot, setShot] = useState<{ blob: Blob; url: string }>()
  const [open, setOpen] = useState(true)

  useEffect(() => {
    paramsRef.current = params
  }, [params])

  useEffect(() => () => engineRef.current?.stop(), [])

  async function start() {
    setStatus('starting')
    setError('')
    try {
      engineRef.current = await startEngine(canvasRef.current!, videoRef.current!, () => paramsRef.current, setStats)
      setStatus('running')
    } catch (cause) {
      setError(cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause))
      setStatus('idle')
    }
  }

  async function capture() {
    const blob = await engineRef.current!.capture()
    setShot({ blob, url: URL.createObjectURL(blob) })
  }

  async function share() {
    if (!shot) return
    const file = new File([shot.blob], 'tattoo-try-on.jpg', { type: shot.blob.type })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {})
    } else {
      const link = document.createElement('a')
      link.href = shot.url
      link.download = file.name
      link.click()
    }
  }

  function closeShot() {
    if (shot) URL.revokeObjectURL(shot.url)
    setShot(undefined)
  }

  return (
    <>
      <div className="stage">
        <canvas ref={canvasRef} />
        <video ref={videoRef} playsInline muted />
      </div>

      {status !== 'running' && (
        <div className="center">
          <div>PROTOTYPE: hand-anchored forearm decal</div>
          <button onClick={start} disabled={status === 'starting'}>
            {status === 'starting' ? 'Starting…' : 'Start camera'}
          </button>
          {error && <div className="error">{error}</div>}
        </div>
      )}

      {status === 'running' && (
        <>
          {stats && (
            <div className="hud">
              {`${stats.backend}  ${stats.video}\n` +
                `infer ${stats.inferMs.toFixed(1)} ms\n` +
                `frame ${stats.frameMs.toFixed(1)} ms (${(1000 / stats.frameMs).toFixed(0)} fps)\n` +
                `track ${stats.track}  limb ${stats.lengthPx.toFixed(0)} px`}
            </div>
          )}
          <div className="panel">
            {open && (
              <>
            <div className="row">
              <select
                value={params.tracker}
                onChange={(event) => setParams({ ...params, tracker: event.target.value as Params['tracker'] })}
              >
                <option value="pose">pose (wide shot)</option>
                <option value="hand">hand (close-up)</option>
              </select>
              {params.tracker === 'pose' && (
                <select
                  value={params.limb}
                  onChange={(event) => setParams({ ...params, limb: event.target.value as LimbName })}
                >
                  {Object.keys(LIMBS).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              )}
            </div>
            {SLIDERS.map(({ key, label, ...range }) => (
              <label key={key}>
                {label}
                <input
                  type="range"
                  {...range}
                  value={params[key] as number}
                  onChange={(event) => setParams({ ...params, [key]: event.target.valueAsNumber })}
                />
                {params[key] as number}
              </label>
            ))}
              </>
            )}
            <div className="row">
              <button onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Controls'}</button>
              {TOGGLES.map((key) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={params[key]}
                    onChange={(event) => setParams({ ...params, [key]: event.target.checked })}
                  />
                  {key}
                </label>
              ))}
              <label className="file">
                Design
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) void engineRef.current?.setDesign(URL.createObjectURL(file))
                  }}
                />
              </label>
              <button onClick={capture}>Save</button>
            </div>
          </div>
        </>
      )}

      {shot && (
        <div className="shot">
          <img src={shot.url} alt="Captured try-on" />
          <div className="row">
            <button onClick={share}>Share / download</button>
            <button onClick={closeShot}>Close</button>
          </div>
        </div>
      )}
    </>
  )
}
