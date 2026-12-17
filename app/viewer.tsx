'use client'
import { useEffect, useRef, useState, useCallback, type CSSProperties, type PointerEvent } from 'react'
import { X, Info, Expand, ZoomIn, ZoomOut, Bookmark, Link2, Check, Play, Pause } from 'lucide-react'
import { demo, fields, path, type Catalog, type Print } from '@/lib/catalog'
import { FrameControls, Picture, useSwipe } from './prints'
import { pairsFor } from './pairings'

type Props = {
  photo: Print
  group: Print[]
  autoplay: boolean
  data: Catalog
  saved: boolean
  volatile: boolean
  toggle: (photo: Print) => void
  close: () => void
  visit: (p: Print) => void
  go: (name: string) => void
}

const exposure = 7200
export function Viewer({
  photo,
  group,
  autoplay,
  data,
  saved,
  volatile,
  toggle,
  close,
  visit,
  go,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeDetails = useRef<HTMLButtonElement>(null)
  const detailsToggle = useRef<HTMLButtonElement>(null)
  const hideToggle = useRef<HTMLButtonElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLButtonElement>(null)
  const [info, setInfo] = useState(false)
  const [clean, setClean] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [playing, setPlaying] = useState(autoplay)
  const [notice, notify] = useState('')
  const [copyField, setCopyField] = useState('')
  const [ready, setReady] = useState('')
  const [previous, setPrevious] = useState<Print | null>(null)
  const at = group.indexOf(photo)
  const name = data.collections.find((c) => c.id === photo.collection)?.name
  const lead = photo.story.trim().match(/^.+?[.!?](?=\s|$)/)?.[0]
  const pair = pairsFor(data).find((pair) => pair.prints.includes(photo))
  const articles = data.journal.filter(
    (e) => e.kind.trim().toLowerCase() !== 'diptych' && e.prints.includes(photo.id),
  )
  const ids = new Set([
    ...data.photos.filter((p) => p.collection === photo.collection).map((p) => p.id),
    ...(pair?.prints.map((p) => p.id) ?? []),
    ...articles.flatMap((e) => e.prints),
    ...group.map((p) => p.id),
  ])
  ids.delete(photo.id)
  const related = [...ids].slice(0, 3).map((k) => data.photos.find((p) => p.id === k)!)
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null)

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
  useEffect(() => {
    if (info) closeDetails.current?.focus({ preventScroll: true })
    if (clean) image.current?.focus({ preventScroll: true })
  }, [info, clean])
  useEffect(() => {
    const preload = image.current?.querySelector('img')
    if (!preload) return
    let active = true
    const finish = () => {
      if (active) setReady(photo.id)
    }
    if (preload.complete) void preload.decode().then(finish, finish)
    else {
      preload.addEventListener('load', finish)
      preload.addEventListener('error', finish)
    }
    return () => {
      active = false
      preload.removeEventListener('load', finish)
      preload.removeEventListener('error', finish)
    }
  }, [photo])
  useEffect(() => {
    if (!notice) return
    const handle = setTimeout(() => notify(''), 2100)
    return () => clearTimeout(handle)
  }, [notice])
  useEffect(() => {
    if (!previous || ready !== photo.id) return
    const handle = setTimeout(() => setPrevious(null), 950)
    return () => clearTimeout(handle)
  }, [previous, ready, photo])
  function dismissInfo() {
    setInfo(false)
    requestAnimationFrame(() => detailsToggle.current?.focus({ preventScroll: true }))
  }
  function switchInfo() {
    if (info) {
      dismissInfo()
      return
    }
    setPlaying(false)
    setZoom(false)
    setClean(false)
    setInfo(true)
  }
  function switchClean() {
    if (clean) requestAnimationFrame(() => hideToggle.current?.focus({ preventScroll: true }))
    setClean(!clean)
  }
  const jump = useCallback(
    (next: Print) => {
      if (next === photo) return
      if (info) requestAnimationFrame(() => detailsToggle.current?.focus({ preventScroll: true }))
      setInfo(false)
      setZoom(false)
      setCopyField('')
      notify('')
      drag.current = null
      setPrevious(photo)
      visit(next)
    },
    [info, visit, photo],
  )
  function step(direction: number) {
    setPlaying(false)
    jump(group[(at + direction + group.length) % group.length])
  }
  const gesture = useSwipe(step)
  function play() {
    if (playing) {
      setPlaying(false)
      return
    }
    if (at === group.length - 1) jump(group[0])
    setZoom(false)
    setPlaying(true)
  }
  useEffect(() => {
    if (!playing || ready !== photo.id) return
    const timer = setTimeout(() => {
      if (at === group.length - 1) {
        setPlaying(false)
        setClean(false)
        notify('End of selection')
      } else jump(group[at + 1])
    }, exposure)
    const stop = () => {
      if (document.hidden) setPlaying(false)
    }
    document.addEventListener('visibilitychange', stop)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [playing, ready, at, group, photo.id, jump])
  async function copy() {
    const link = location.href
    try {
      await navigator.clipboard.writeText(link)
      notify('Link copied')
    } catch {
      setCopyField(link)
    }
  }
  function save() {
    toggle(photo)
    notify(saved ? 'Removed from saved' : volatile ? 'Saved for this visit' : 'Saved on this device')
  }
  function zoomAt(x = 0.5, y = 0.5) {
    setPlaying(false)
    setZoom(!zoom)
    const area = stage.current
    if (!area || zoom) return
    requestAnimationFrame(() => {
      area.scrollLeft = area.scrollWidth * x - area.clientWidth / 2
      area.scrollTop = area.scrollHeight * y - area.clientHeight / 2
    })
  }
  function startPan(e: PointerEvent<HTMLButtonElement>) {
    drag.current = null
    if (!zoom || e.pointerType !== 'mouse' || !stage.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      left: stage.current.scrollLeft,
      top: stage.current.scrollTop,
      moved: false,
    }
  }
  function pan(e: PointerEvent<HTMLButtonElement>) {
    const origin = drag.current
    if (!origin || !e.buttons || !stage.current || !zoom) return
    const dx = e.clientX - origin.x,
      dy = e.clientY - origin.y
    if (Math.hypot(dx, dy) > 4) origin.moved = true
    stage.current.scrollLeft = origin.left - dx
    stage.current.scrollTop = origin.top - dy
  }
  const currentStyle = {
    '--aspect': photo.width / photo.height,
    '--accent': photo.accent,
    '--duration': exposure + 'ms',
  } as CSSProperties
  return (
    <dialog
      ref={dialog}
      style={currentStyle}
      className={
        'viewer' +
        (clean ? ' clean' : '') +
        (info ? ' show-info' : '') +
        (zoom ? ' zoomed' : '') +
        (playing ? ' playing' : '')
      }
      aria-label={photo.title}
      onCancel={(e) => {
        e.preventDefault()
        if (info) dismissInfo()
        else if (zoom) setZoom(false)
        else if (clean) switchClean()
        else close()
      }}
      onKeyDown={(e) => {
        if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return
        if (e.key === 'i') {
          switchInfo()
          return
        }
        if (info) return
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault()
          step(e.key === 'ArrowRight' ? 1 : -1)
        }
        if (e.key === 's') save()
        if (e.key === 'h') switchClean()
        if (e.key === 'p' && group.length > 1) play()
      }}
    >
      <div className="view-top" inert={info}>
        <div className="playback">
          <button
            className="icon close"
            aria-label="Close photograph"
            title="Close (Escape)"
            onClick={close}
          >
            <X />
          </button>
          {group.length > 1 && (
            <button
              className="play-toggle"
              title="Play or pause (P)"
              aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
              onClick={play}
            >
              {playing ? (
                <Pause size={16} fill="currentColor" />
              ) : (
                <Play size={16} fill="currentColor" />
              )}
              <span>{playing ? 'Pause' : 'Play'}</span>
            </button>
          )}
        </div>
        <div className="tools">
          <button
            className="icon"
            aria-label={saved ? 'Remove from saved' : 'Save photograph'}
            title="Save photograph (S)"
            aria-pressed={saved}
            onClick={save}
          >
            <Bookmark fill={saved ? 'currentColor' : 'none'} />
          </button>
          <button
            className="icon"
            aria-label="Copy photograph link"
            title="Copy photograph link"
            onClick={copy}
          >
            {notice === 'Link copied' ? <Check /> : <Link2 />}
          </button>
          <button
            className="icon"
            aria-label={zoom ? 'Zoom out' : 'Zoom in'}
            title="Zoom"
            onClick={() => zoomAt()}
          >
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </button>
          <button
            ref={hideToggle}
            className="icon"
            aria-label="Hide controls"
            title="Hide controls (H)"
            onClick={switchClean}
          >
            <Expand />
          </button>
          <button
            ref={detailsToggle}
            aria-pressed={info}
            aria-label="Details"
            className="info-toggle"
            title="Details (I)"
            onClick={switchInfo}
          >
            <Info size={18} />
            <span>Details</span>
          </button>
        </div>
      </div>
      <div className="print-stage" ref={stage} {...(!zoom && !info ? gesture : {})}>
        {previous && !zoom && (
          <span className={'outgoing' + (ready === photo.id ? ' dissolved' : '')} aria-hidden="true">
            <Picture mode="full" p={previous} />
          </span>
        )}
        <button
          ref={image}
          tabIndex={info ? -1 : 0}
          aria-label={clean ? 'Show controls' : zoom ? 'Return to fit' : 'Enlarge photograph'}
          className="print-main"
          onPointerDown={startPan}
          onPointerMove={pan}
          onPointerCancel={() => {
            drag.current = null
          }}
          onClick={(e) => {
            if (drag.current?.moved) {
              drag.current = null
              return
            }
            if (info) {
              dismissInfo()
              return
            }
            if (clean) {
              switchClean()
              return
            }
            const r = e.currentTarget.querySelector('img')?.getBoundingClientRect()
            if (r && e.detail) zoomAt((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
            else zoomAt()
          }}
        >
          <Picture key={photo.id} mode="full" p={photo} />
        </button>
        {lead && lead.length <= 120 && photo.width / photo.height > 1.3 && !zoom && !clean && !info && (
          <p className="phone-story" key={'note-' + photo.id}>
            {lead}
          </p>
        )}
        {playing && ready === photo.id && (
          <span className="clock-line" aria-hidden="true" key={photo.id} />
        )}
      </div>
      <div className="view-bottom" inert={info}>
        <div
          aria-live={playing ? 'off' : 'polite'}
          aria-atomic="true"
          key={photo.id}
          className="view-caption"
        >
          <h2>{photo.title}</h2>
          <small>
            {name}
            {photo.metadata.location ? ' · ' + photo.metadata.location : ''}
            {demo(photo) ? '  /  AI-generated demo' : ''}
          </small>
        </div>
        <FrameControls at={at} count={group.length} step={step} />
      </div>
      <span role="status" className="view-status">
        {notice}
      </span>
      {copyField && (
        <div className="link-box">
          <label>
            Photograph link
            <input
              readOnly
              value={copyField}
              onFocus={(e) => e.target.select()}
              ref={(el) => {
                if (el) el.focus()
              }}
            />
          </label>
          <button className="icon" aria-label="Close link" onClick={() => setCopyField('')}>
            <X />
          </button>
        </div>
      )}
      {info && (
        <aside className="details" aria-label="Photograph details">
          <button className="icon" ref={closeDetails} aria-label="Close details" onClick={dismissInfo}>
            <X />
          </button>
          <p className="eyebrow">{name}</p>
          <h2>{photo.title}</h2>
          <p>{photo.story}</p>
          <button className="text-link inquire" onClick={()=>go('anatomy/'+photo.id)}>Anatomy of this capture</button>
          <button className="text-link inquire" onClick={()=>go('print/'+photo.id)}>Preview in Print Room</button>
          {demo(photo) ? (
            <p className="muted">
              AI-generated demonstration image. This is a placeholder for the photographer’s work.
            </p>
          ) : (
            <button className="text-link inquire" onClick={() => go('contact/' + photo.id)}>
              Ask about a print
            </button>
          )}
          <dl>
            {Object.entries(fields).map(([key, label]) => {
              const value = photo.metadata[key as keyof typeof fields]
              return value ? (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ) : null
            })}
          </dl>
          {articles.map((e) => (
            <button className="read-story" key={e.id} onClick={() => go('journal/' + e.id)}>
              <small className="eyebrow">Read the {e.kind.toLowerCase()}</small>
              <span>{e.title}</span>
            </button>
          ))}
          {related.length > 0 && (
            <>
              <h3>Related photographs</h3>
              <div className="related">
                {related.map((p) => (
                  <button key={p.id} onClick={() => jump(p)} aria-label={p.title}>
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
