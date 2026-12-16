'use client'
import { useEffect, useRef, useState, type CSSProperties, type TouchEvent } from 'react'
import { flushSync } from 'react-dom'
import { ChevronLeft, ChevronRight, X, Info, Expand, Shrink, ZoomIn, ZoomOut } from 'lucide-react'
import { demo, path, fields, type Print, type Catalog, formatted } from '@/lib/catalog'

export function Picture({
  p,
  mode = 'normal',
  sizes = '(max-width:700px) 100vw, 60vw',
}: {
  p: Print
  mode?: 'normal' | 'cover' | 'small' | 'full'
  sizes?: string
}) {
  const small = mode === 'small'
  const responsive = !small && mode !== 'full' && p.width > (demo(p) ? 900 : 1200)
  const srcSet = (ext: string) =>
    path(p, 'md', ext) +
    ' ' +
    Math.min(p.width, demo(p) ? 900 : 1200) +
    'w, ' +
    path(p, 'full', ext) +
    ' ' +
    p.width +
    'w'
  return (
    <picture>
      {demo(p) && !small && (
        <source
          type="image/avif"
          srcSet={responsive ? srcSet('avif') : path(p, 'full', 'avif')}
          sizes={sizes}
        />
      )}
      <img
        src={path(p, small ? 'sm' : 'full')}
        alt={small ? '' : p.alt}
        width={p.width}
        height={p.height}
        srcSet={responsive ? srcSet('webp') : undefined}
        sizes={responsive ? sizes : undefined}
        style={{ objectPosition: p.x + '% ' + p.y + '%' }}
        loading={mode === 'normal' ? 'lazy' : 'eager'}
        fetchPriority={mode === 'cover' ? 'high' : 'auto'}
        decoding="async"
        draggable={false}
      />
    </picture>
  )
}

export function swipe(step: (n: number) => void) {
  let start: { x: number; y: number } | null = null
  return {
    onTouchStart: (e: TouchEvent) => {
      start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
    },
    onTouchEnd: (e: TouchEvent) => {
      if (!start || e.touches.length) return
      const dx = e.changedTouches[0].clientX - start.x
      const dy = e.changedTouches[0].clientY - start.y
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx > 0 ? -1 : 1)
      start = null
    },
  }
}
export function FrameControls({
  at,
  count,
  step,
}: {
  at: number
  count: number
  step: (n: number) => void
}) {
  if (count < 2) return null
  return (
    <div className="steps">
      <span className="counter" aria-live="polite">
        {formatted(at + 1)}{' '}
        <span className="meter">
          <i style={{ width: ((at + 1) / count) * 100 + '%' }} />
        </span>{' '}
        <span>{formatted(count)}</span>
      </span>
      <button className="round" aria-label="Previous photograph" onClick={() => step(-1)}>
        <ChevronLeft />
      </button>
      <button className="round" aria-label="Next photograph" onClick={() => step(1)}>
        <ChevronRight />
      </button>
    </div>
  )
}
export type Open = (p: Print, element: HTMLElement, group?: Print[]) => void
export function Tile({
  photo,
  open,
  group,
  sizes,
}: {
  photo: Print
  open: Open
  group?: Print[]
  sizes?: string
}) {
  return (
    <button className="tile" onClick={(e) => open(photo, e.currentTarget, group)}>
      <Picture p={photo} sizes={sizes} />
      <span>
        {photo.title}
        {demo(photo) && <small>AI demo</small>}
      </span>
    </button>
  )
}
export function change(run: () => void) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    run()
    return
  }
  document.startViewTransition(() => flushSync(run))
}
export function Viewer({
  first,
  group,
  data,
  close,
}: {
  first: Print
  group: Print[]
  data: Catalog
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [photo, setPhoto] = useState(first)
  const [info, setInfo] = useState(false)
  const [clean, setClean] = useState(false)
  const [zoom, setZoom] = useState(false)
  const sequence = group.includes(photo) ? group : data.photos
  const at = sequence.findIndex((p) => p.id === photo.id)
  const similar = data.photos.filter((p) => p.id !== photo.id)
  const related = [
    ...similar.filter((p) => p.collection === photo.collection),
    ...similar.filter((p) => p.collection !== photo.collection),
  ].slice(0, 3)
  function visit(p: Print) {
    setPhoto(p)
    setZoom(false)
    setInfo(false)
  }
  function step(n: number) {
    visit(sequence[(at + n + sequence.length) % sequence.length])
  }
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    const lock = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = lock
      el.close()
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      className={
        'viewer' + (clean ? ' clean' : '') + (info ? ' show-info' : '') + (zoom ? ' zoomed' : '')
      }
      style={{ '--accent': photo.accent } as CSSProperties}
      aria-label={photo.title}
      onCancel={(e) => {
        e.preventDefault()
        if (zoom) setZoom(false)
        else if (info) setInfo(false)
        else if (clean) setClean(false)
        else close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') step(1)
        if (e.key === 'ArrowLeft') step(-1)
        if (e.key === 'i') {
          setInfo(!info)
          setClean(false)
        }
      }}
    >
      <div className="view-top">
        <button className="icon close" aria-label="Close photograph" onClick={close}>
          <X />
        </button>
        <div className="tools">
          <button
            className="icon"
            aria-label={zoom ? 'Zoom out' : 'Zoom in'}
            onClick={() => setZoom(!zoom)}
          >
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </button>
          <button
            className="icon"
            aria-label={clean ? 'Show controls' : 'Hide controls'}
            onClick={() => {
              setClean(!clean)
              setInfo(false)
            }}
          >
            {clean ? <Shrink /> : <Expand />}
          </button>
          <button
            aria-pressed={info}
            className="info-toggle"
            onClick={() => {
              setInfo(!info)
              setClean(false)
            }}
          >
            <Info size={18} /> Details
          </button>
        </div>
      </div>
      <div className="print-stage" {...(!zoom ? swipe(step) : {})}>
        <button
          aria-label={clean ? 'Show controls' : zoom ? 'Return to fit' : 'Enlarge photograph'}
          className="print-main"
          onClick={() => (clean ? setClean(false) : setZoom(!zoom))}
        >
          <Picture mode="full" p={photo} />
        </button>
      </div>
      <div className="view-bottom">
        <div>
          <h2>{photo.title}</h2>
          <small>
            {data.collections.find((g) => g.id === photo.collection)?.name}
            {demo(photo) ? '  /  AI-generated demo' : ''}
          </small>
        </div>
        <FrameControls at={at} count={sequence.length} step={step} />
      </div>
      {info && (
        <aside className="details">
          <button className="icon" aria-label="Close details" onClick={() => setInfo(false)}>
            <X />
          </button>
          <p className="eyebrow">{data.collections.find((g) => g.id === photo.collection)?.name}</p>
          <h2>{photo.title}</h2>
          <p>{photo.story}</p>
          {demo(photo) && (
            <p className="muted">
              AI-generated demonstration image. This is a placeholder for the photographer’s work.
            </p>
          )}
          <dl>
            {Object.entries(fields).map(([k, label]) => {
              const v = photo.metadata[k as keyof typeof fields]
              return v ? (
                <div key={k}>
                  <dt>{label}</dt>
                  <dd>{v}</dd>
                </div>
              ) : null
            })}
          </dl>
          {related.length > 0 && (
            <>
              <h3>Related photographs</h3>
              <div className="related">
                {related.map((p) => (
                  <button key={p.id} onClick={() => visit(p)} aria-label={p.title}>
                    <Picture p={p} mode="small" />
                  </button>
                ))}
              </div>
            </>
          )}
          <a href={path(photo)} target="_blank" rel="noopener" className="text-link">
            Open full resolution
          </a>
        </aside>
      )}
    </dialog>
  )
}
