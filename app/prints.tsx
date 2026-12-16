'use client'
import { useRef, type TouchEvent } from 'react'
import { flushSync } from 'react-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { demo, path, type Print, formatted } from '@/lib/catalog'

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

export function useSwipe(step: (n: number) => void) {
  const point = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart: (e: TouchEvent) => {
      point.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
    },
    onTouchCancel: () => {
      point.current = null
    },
    onTouchEnd: (e: TouchEvent) => {
      const start = point.current
      point.current = null
      if (!start || e.touches.length) return
      const dx = e.changedTouches[0].clientX - start.x
      const dy = e.changedTouches[0].clientY - start.y
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx > 0 ? -1 : 1)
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
export type Open = (p: Print, element: HTMLElement, group?: Print[], autoplay?: boolean) => void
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
