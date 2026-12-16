'use client'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Maximize, Minimize, Menu, X } from 'lucide-react'
import { demo, type Catalog, type Print } from '@/lib/catalog'
import { Cover } from './cover'
import { type Open, Tile, Viewer, change } from './prints'
import { Archive, Journal, About, Contact } from './sections'

function Sound() {
  const [playing, set] = useState(false)
  const sound = useRef<AudioContext | null>(null)
  useEffect(
    () => () => {
      void sound.current?.close()
    },
    [],
  )
  async function toggle() {
    if (sound.current) {
      const ctx = sound.current
      if (playing) await ctx.suspend()
      else await ctx.resume()
      set(ctx.state === 'running')
      return
    }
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
    await ctx.resume()
    set(true)
  }
  return (
    <button
      className="sound"
      onClick={toggle}
      aria-pressed={playing}
      aria-label={'Ambient sound ' + (playing ? 'on' : 'off')}
    >
      <span className="wave">
        {[5, 11, 18, 9, 15, 7, 4].map((h, i) => (
          <i key={i} style={{ height: h, animationDelay: i * -0.22 + 's' }} />
        ))}
      </span>
      <span>Sound {playing ? 'on' : 'off'}</span>
    </button>
  )
}
const pages = ['Exhibition', 'Archive', 'Journal', 'About', 'Contact']
function Header({ page, go }: { page: string; go: (page: string) => void }) {
  const [open, setOpen] = useState(false)
  const [screen, setScreen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [supported, setSupported] = useState(false)
  useEffect(() => {
    const scroll = () => setScrolled(scrollY > 40)
    const full = () => setScreen(!!document.fullscreenElement)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const initial = requestAnimationFrame(() => {
      setSupported(document.fullscreenEnabled)
      scroll()
    })
    document.addEventListener('fullscreenchange', full)
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('keydown', key)
    return () => {
      cancelAnimationFrame(initial)
      document.removeEventListener('fullscreenchange', full)
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('keydown', key)
    }
  }, [])
  function jump(name: string) {
    setOpen(false)
    go(name)
  }
  return (
    <header
      className={
        'masthead' + (open ? ' nav-open' : '') + (scrolled || page !== 'exhibition' ? ' compact' : '')
      }
    >
      <a
        className="signature"
        href="#exhibition"
        aria-label="Shreyansh Kumar Singh — Exhibition"
        onClick={(e) => {
          e.preventDefault()
          jump('exhibition')
        }}
      >
        SKS<span>.</span>
      </a>
      <nav aria-label="Main">
        {pages.map((label) => (
          <a
            key={label}
            href={'#' + label.toLowerCase()}
            aria-current={page === label.toLowerCase() ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault()
              jump(label.toLowerCase())
            }}
          >
            {label}
          </a>
        ))}
      </nav>
      <div className="utilities">
        <Sound />
        {supported && (
          <button
            className="fullscreen icon"
            aria-label={screen ? 'Exit full screen' : 'Full screen'}
            onClick={() => {
              if (screen) void document.exitFullscreen()
              else void document.documentElement.requestFullscreen()
            }}
          >
            {screen ? <Minimize /> : <Maximize />}
          </button>
        )}
        <button
          className="nav-toggle icon"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}

export default function Exhibition({ data }: { data: Catalog }) {
  const [route, setRoute] = useState('exhibition')
  const [page, entry] = route.split('/')
  const featured = useMemo(() => {
    const a = data.photos.filter((p) => p.featured)
    return a.length ? a : data.photos
  }, [data])
  const [current, setCurrent] = useState(featured[0])
  const [world, setWorld] = useState(current?.collection)
  const [filter, setFilter] = useState('all')
  const [viewer, setViewer] = useState<{ first: Print; group: Print[] } | null>(null)
  const source = useRef<HTMLElement | null>(null)
  const chapter = useRef<HTMLElement>(null)
  const collection = data.collections.find((c) => c.id === world)
  const series = data.photos.filter((p) => p.collection === world)
  const pathName = () => {
    const value = location.hash.slice(1)
    return pages.some((p) => p.toLowerCase() === value.split('/')[0]) ? value : 'exhibition'
  }
  useEffect(() => {
    const initial = requestAnimationFrame(() => setRoute(pathName()))
    function back() {
      setRoute(pathName())
      if (!history.state?.view) setViewer(null)
    }
    window.addEventListener('popstate', back)
    return () => {
      cancelAnimationFrame(initial)
      window.removeEventListener('popstate', back)
    }
  }, [])
  useEffect(() => {
    if (viewer || !source.current) return
    source.current.focus({ preventScroll: true })
    source.current = null
  }, [viewer])
  function go(name: string) {
    if (route === name) {
      window.scrollTo({
        top: 0,
        behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
      })
      return
    }
    history.pushState({}, '', '#' + name)
    change(() => {
      setRoute(name)
      window.scrollTo(0, 0)
      document.getElementById('content')?.focus({ preventScroll: true })
    })
  }
  function explore() {
    chapter.current?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
  }
  const show: Open = (first, el, group) => {
    source.current = el
    el.style.viewTransitionName = 'selected'
    history.pushState({ view: true }, '', location.href)
    change(() => {
      el.style.viewTransitionName = ''
      setViewer({ first, group: group || data.photos })
    })
  }
  function close() {
    change(() => {
      setViewer(null)
      if (source.current) {
        const el = source.current
        el.style.viewTransitionName = 'selected'
        setTimeout(() => {
          el.style.viewTransitionName = ''
        }, 700)
      }
      if (history.state?.view) history.back()
    })
  }
  function select(p: Print) {
    setCurrent(p)
    setWorld(p.collection)
  }
  const chapterView = (id: string) => {
    setWorld(id)
    const first = featured.find((p) => p.collection === id)
    if (first) setCurrent(first)
    explore()
  }
  const hasDemo = data.photos.some(demo)
  return (
    <div className="exhibition" style={{ '--accent': current?.accent || '#ff945d' } as CSSProperties}>
      <a className="skip" href="#content">
        Skip navigation
      </a>
      <Header page={page} go={go} />
      <main id="content" tabIndex={-1}>
        {page === 'exhibition' &&
          (current && collection ? (
            <>
              <Cover
                current={current}
                photos={featured}
                data={data}
                select={select}
                open={show}
                explore={explore}
              />
              <section className={'world ' + collection.style} ref={chapter}>
                <div className="categories">
                  {data.collections.map((c) => (
                    <button key={c.id} aria-pressed={world === c.id} onClick={() => chapterView(c.id)}>
                      {c.name}
                    </button>
                  ))}
                </div>
                <div key={world} className="composition">
                  <div className="world-head">
                    <div>
                      <p className="eyebrow">
                        {collection.name}
                        {collection.style === 'story' ? '' : ' photography'}
                      </p>
                      <h2>{collection.title}</h2>
                    </div>
                    <p>{collection.introduction}</p>
                  </div>
                  <div className="prints">
                    {series.map((p) => (
                      <Tile key={p.id} photo={p} open={show} group={series} />
                    ))}
                  </div>
                </div>
                <div className="continue">
                  <button
                    className="text-link"
                    onClick={() => {
                      setFilter(world)
                      go('archive')
                    }}
                  >
                    Open in archive
                  </button>
                  {data.collections.length > 1 && (
                    <button
                      className="text-link"
                      onClick={() =>
                        chapterView(
                          data.collections[
                            (data.collections.indexOf(collection) + 1) % data.collections.length
                          ].id,
                        )
                      }
                    >
                      Next collection
                    </button>
                  )}
                </div>
              </section>
            </>
          ) : (
            <div className="inner">
              <h1>Between exhibitions</h1>
              <button className="text-link" onClick={() => go('contact')}>
                Contact Shreyansh
              </button>
            </div>
          ))}
        {page === 'archive' && (
          <Archive data={data} filter={filter} setFilter={setFilter} open={show} />
        )}
        {page === 'journal' && <Journal data={data} entry={entry} go={go} open={show} />}
        {page === 'about' && <About data={data} go={go} open={show} />}
        {page === 'contact' && <Contact data={data} />}
      </main>
      <footer>
        <span>Shreyansh Kumar Singh</span>
        {hasDemo && <small>Images marked “AI demo” are generated placeholders.</small>}
        <button className="text-link" onClick={() => go(page === 'contact' ? 'exhibition' : 'contact')}>
          {page === 'contact' ? 'Return to exhibition' : 'Get in touch'}
        </button>
      </footer>
      {viewer && <Viewer {...viewer} data={data} close={close} />}
    </div>
  )
}
