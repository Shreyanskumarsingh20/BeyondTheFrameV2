'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { CirclePlus, Play } from 'lucide-react'
import { type Print, type Catalog, demo } from '@/lib/catalog'
import { type Open, Picture, FrameControls, useSwipe } from './prints'

export function Cover({
  photos,
  current,
  data,
  select,
  open,
  explore,
}: {
  photos: Print[]
  current: Print
  data: Catalog
  select: (p: Print) => void
  open: Open
  explore: () => void
}) {
  const at = photos.indexOf(current)
  const category = data.collections.find((g) => g.id === current.collection)!
  const section = useRef<HTMLElement>(null)
  const thumb = useRef<HTMLButtonElement>(null)
  const main = useRef<HTMLButtonElement>(null)
  const [before, setBefore] = useState<Print | null>(null)
  const last = useRef(current)
  function step(n: number) {
    select(photos[(at + n + photos.length) % photos.length])
  }
  const gesture = useSwipe(step)
  useEffect(() => {
    const check = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        window.scrollY > innerHeight * 0.6 ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        select(photos[(at + (e.key === 'ArrowRight' ? 1 : -1) + photos.length) % photos.length])
      }
    }
    window.addEventListener('keydown', check)
    return () => window.removeEventListener('keydown', check)
  }, [photos, select, at])
  useEffect(() => {
    if (last.current.id !== current.id) {
      setBefore(last.current)
      last.current = current
    }
    const item = thumb.current
    if (item?.parentElement) {
      const strip = item.parentElement
      strip.scrollTo({
        left: item.offsetLeft - strip.clientWidth / 2 + item.clientWidth / 2,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
    const t = setTimeout(() => setBefore(null), 1500)
    return () => clearTimeout(t)
  }, [current])
  useEffect(() => {
    const el = section.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    let x = 0,
      y = 0
    function paint() {
      raf = 0
      if (reduced.matches || scrollY > innerHeight) return
      el.style.setProperty('--dx', x + 'px')
      el.style.setProperty('--dy', y + 'px')
      el.style.setProperty('--travel', Math.min(scrollY, innerHeight) * 0.17 + 'px')
      el.style.setProperty('--fade', String(Math.max(0, 1 - (scrollY / innerHeight) * 1.6)))
    }
    function update() {
      if (!raf) raf = requestAnimationFrame(paint)
    }
    function pointer(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || navigator.hardwareConcurrency < 4) return
      x = (0.5 - e.clientX / innerWidth) * 16
      y = (0.5 - e.clientY / innerHeight) * 12
      update()
    }
    window.addEventListener('scroll', update, { passive: true })
    el.addEventListener('pointermove', pointer)
    return () => {
      window.removeEventListener('scroll', update)
      el.removeEventListener('pointermove', pointer)
      cancelAnimationFrame(raf)
    }
  }, [])
  return (
    <section
      ref={section}
      className={'cover ' + category.style}
      aria-label="Featured photographs"
      style={{ '--accent': current.accent } as CSSProperties}
      {...gesture}
    >
      <button
        className="scene"
        ref={main}
        onClick={(e) => open(current, e.currentTarget, photos)}
        aria-label={'Open ' + current.title}
      >
        <span className="camera">
          {before && (
            <span className="old-frame" aria-hidden="true">
              <Picture p={before} mode="cover" sizes="100vw" />
            </span>
          )}
          <span className="new-frame" key={current.id}>
            <Picture p={current} mode="cover" sizes="100vw" />
          </span>
        </span>
      </button>
      <div className="shade" />
      <div className="cover-type">
        <div className="byline eyebrow">
          <i />
          Shreyansh Kumar Singh
        </div>
        <h1>
          Beyond
          <br />
          <em>the</em> Frame
        </h1>
        <p>Some moments are seen. Others are felt.</p>
        {data.photos.length > 1 && (
          <button
            className="play-cover"
            onClick={(e) => {
              const order = data.collections.flatMap((g) =>
                data.photos.filter((p) => p.collection === g.id),
              )
              const index = order.indexOf(current)
              open(current, e.currentTarget, [...order.slice(index), ...order.slice(0, index)], true)
            }}
          >
            <span>
              <Play aria-hidden="true" size={14} fill="currentColor" />
            </span>{' '}
            Play exhibition
          </button>
        )}
      </div>
      <button
        className="photo-credit"
        onClick={() => main.current?.click()}
        aria-label={
          'View ' + current.title + ' — ' + category.name + (demo(current) ? ' — AI demo' : '')
        }
      >
        <CirclePlus size={17} />
        <span>
          {category.name}
          {demo(current) && ' · AI demo'}
        </span>
      </button>
      <div className="console">
        <button onClick={explore} className="explore">
          <span className="mouse" />
          <span>Scroll to explore</span>
        </button>
        <div
          className="strip"
          role="group"
          aria-label="Filmstrip"
          onTouchStart={(e) => e.stopPropagation()}
        >
          {photos.map((p) => (
            <button
              ref={p === current ? thumb : null}
              key={p.id}
              aria-label={'Show ' + p.title}
              aria-pressed={p === current}
              onClick={() => (p === current ? main.current?.click() : select(p))}
            >
              <Picture p={p} mode="small" />
            </button>
          ))}
        </div>
        <FrameControls at={at} count={photos.length} step={step} />
      </div>
    </section>
  )
}
