'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Bookmark, Maximize, Minimize, Menu, X } from 'lucide-react'

export const pages = ['Exhibition', 'Archive', 'Journal', 'About', 'Contact']

function Sound() {
  const [playing, setPlaying] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const sound = useRef<AudioContext | null>(null)
  useEffect(() => {
    return () => {
      const ctx = sound.current
      sound.current = null
      if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
    }
  }, [])

  async function toggle() {
    if (typeof AudioContext !== 'function') {
      setUnavailable(true)
      return
    }
    try {
      if (!sound.current) {
        const ctx = new AudioContext()
        sound.current = ctx
        const out = ctx.createGain()
        out.gain.value = 0
        out.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 2)
        out.connect(ctx.destination)
        ;[110, 164.81, 220.18, 277.18, 329.62].forEach((f, i) => {
          const tone = ctx.createOscillator()
          const gain = ctx.createGain()
          const lfo = ctx.createOscillator()
          const depth = ctx.createGain()
          tone.frequency.value = f
          lfo.frequency.value = 0.035 + i * 0.014
          depth.gain.value = 0.27
          gain.gain.value = 0.34
          lfo.connect(depth).connect(gain.gain)
          tone.connect(gain).connect(out)
          tone.start()
          lfo.start()
        })
      }
      const ctx = sound.current
      if (playing) await ctx.suspend()
      else await ctx.resume()
      setPlaying(ctx.state === 'running')
    } catch {
      void sound.current?.close().catch(() => {})
      sound.current = null
      setPlaying(false)
      setUnavailable(true)
    }
  }

  if (unavailable)
    return (
      <span role="status" className="audio-message">
        Sound unavailable
      </span>
    )
  return (
    <button
      className="sound"
      onClick={toggle}
      aria-pressed={playing}
      aria-label={'Ambient sound ' + (playing ? 'on' : 'off')}
    >
      <span className="wave" aria-hidden="true">
        {[5, 11, 18, 9, 15, 7, 4].map((h, i) => (
          <i key={i} style={{ height: h, animationDelay: i * -0.22 + 's' }} />
        ))}
      </span>
      <span>Sound {playing ? 'on' : 'off'}</span>
    </button>
  )
}

type HeaderProps = {
  page: string
  go: (page: string) => void
  savedCount?: number
}

export function Header({ page, go, savedCount = 0 }: HeaderProps) {
  const [open, setOpen] = useState(false)
  const [screen, setScreen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [supported, setSupported] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const navigation = useRef<HTMLElement>(null)
  const signature = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const scroll = () => setScrolled(scrollY > 40)
    const full = () => setScreen(!!document.fullscreenElement)
    const initial = requestAnimationFrame(() => {
      setSupported(document.fullscreenEnabled)
      scroll()
      full()
    })
    document.addEventListener('fullscreenchange', full)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      cancelAnimationFrame(initial)
      document.removeEventListener('fullscreenchange', full)
      window.removeEventListener('scroll', scroll)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const nav = navigation.current!
    const wide = matchMedia('(min-width: 861px)')
    const reset = () => setOpen(false)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    nav.scrollTop = 0
    nav.querySelector('a')?.focus({ preventScroll: true })
    wide.addEventListener('change', reset)
    window.addEventListener('popstate', reset)
    return () => {
      document.body.style.overflow = previousOverflow
      wide.removeEventListener('change', reset)
      window.removeEventListener('popstate', reset)
    }
  }, [open])

  function dismiss() {
    setOpen(false)
    toggle.current?.focus({ preventScroll: true })
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (!open) return
    // Keep the cover's keyboard controls idle while the menu is in front.
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      dismiss()
    } else if (event.key === 'Tab') {
      const first = signature.current
      const last = toggle.current
      if (event.shiftKey && event.target === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault()
        first?.focus()
      }
    }
  }

  function jump(event: MouseEvent<HTMLAnchorElement>, name: string) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    event.preventDefault()
    if (open) dismiss()
    go(name)
  }

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setSupported(false)
    }
  }

  return (
    <header
      className={
        'masthead' + (open ? ' nav-open' : '') + (scrolled || page !== 'exhibition' ? ' compact' : '')
      }
      onKeyDown={handleKeys}
    >
      {open && <div className="nav-backdrop" aria-hidden="true" onClick={dismiss} />}
      <a
        ref={signature}
        className="signature"
        href="#exhibition"
        aria-label="Shreyansh Kumar Singh — Exhibition"
        onClick={(event) => jump(event, 'exhibition')}
      >
        SKS<span>.</span>
      </a>
      <nav ref={navigation} id="main-navigation" aria-label="Main">
        {pages.map((label) => (
          <a
            key={label}
            href={'#' + label.toLowerCase()}
            aria-current={page === label.toLowerCase() ? 'page' : undefined}
            onClick={(event) => jump(event, label.toLowerCase())}
          >
            {label}
          </a>
        ))}
        <a href="#print" aria-current={page==='print'?'page':undefined} onClick={e=>jump(e,'print')}>Print Room</a>
        <a href="/studio">Studio</a>
      </nav>
      <div className="utilities">
        {savedCount > 0 && (
          <a
            className="saved-link"
            href="#archive/saved"
            aria-label={`View ${savedCount} saved photograph${savedCount === 1 ? '' : 's'}`}
            onClick={(event) => jump(event, 'archive/saved')}
          >
            <Bookmark size={17} strokeWidth={1.6} aria-hidden="true" />
            {savedCount}
          </a>
        )}
        <Sound />
        {supported && (
          <button
            className="fullscreen icon"
            aria-label={screen ? 'Exit full screen' : 'Full screen'}
            onClick={fullscreen}
          >
            {screen ? <Minimize /> : <Maximize />}
          </button>
        )}
        <button
          ref={toggle}
          className="nav-toggle icon"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="main-navigation"
          onClick={() => (open ? dismiss() : setOpen(true))}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
