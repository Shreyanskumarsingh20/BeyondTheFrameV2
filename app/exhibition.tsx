'use client'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { demo, type Catalog, type Print } from '@/lib/catalog'
import { Anatomy, PrintRoom, specification } from './studies'
import { Cover } from './cover'
import { type Open, Tile, change } from './prints'
import { Viewer } from './viewer'
import { Header, pages } from './header'
import { Pairings } from './pairings'
import { Archive } from './archive'
import { Journal, About, Contact } from './sections'
import { useLightbox } from './lightbox'

type Visit = { photo: Print; group: Print[]; autoplay: boolean }
function validRoute(value: string) {
  return ['print','anatomy'].includes(value.split('/')[0]) || pages.some((p) => p.toLowerCase() === value.split('/')[0]) ? value : 'exhibition'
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
  const [query, setQuery] = useState('')
  const filter = entry === 'saved' || data.collections.some((c) => c.id === entry) ? entry : 'all'
  const { saved, toggle, volatile } = useLightbox(data.photos)
  const [viewer, setViewer] = useState<Visit | null>(null)
  const source = useRef<HTMLElement | null>(null)
  const chapter = useRef<HTMLElement>(null)
  const collection = data.collections.find((c) => c.id === world)
  const series = data.photos.filter((p) => p.collection === world)

  const byId = useMemo(() => new Map(data.photos.map((p) => [p.id, p])), [data.photos])
  useEffect(() => {
    function restore() {
      const hash = location.hash.slice(1)
      const [kind, id] = hash.split('/')
      const photo = kind === 'photo' ? byId.get(id) : null
      if (photo) {
        const state = history.state
        const list: string[] = Array.isArray(state?.prints) ? state.prints : []
        const group = list.flatMap((k) => byId.get(k) ?? [])
        setRoute(validRoute(state?.originPage || 'exhibition'))
        setViewer({ photo, group: group.includes(photo) ? group : data.photos, autoplay: false })
      } else {
        setViewer(null)
        setRoute(validRoute(hash))
        const returnY = history.state?.returnY
        if (typeof returnY === 'number') requestAnimationFrame(() => window.scrollTo(0, returnY))
      }
    }
    const initial = requestAnimationFrame(restore)
    window.addEventListener('popstate', restore)
    return () => {
      cancelAnimationFrame(initial)
      window.removeEventListener('popstate', restore)
    }
  }, [byId, data.photos])
  useEffect(() => {
    if (viewer || !source.current) return
    if (source.current.isConnected) source.current.focus({ preventScroll: true })
    else document.getElementById('content')?.focus({ preventScroll: true })
    source.current = null
  }, [viewer])
  function go(name: string) {
    if (route === name && !viewer) {
      window.scrollTo({
        top: 0,
        behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
      })
      return
    }
    const fromViewer = !!viewer
    if (fromViewer) {
      source.current = null
      history.replaceState({}, '', '#' + name)
    } else history.pushState({}, '', '#' + name)
    if (name === 'archive' || name === 'archive/saved') setQuery('')
    change(() => {
      setViewer(null)
      setRoute(name)
      window.scrollTo(0, 0)
      requestAnimationFrame(() => document.getElementById('content')?.focus({ preventScroll: true }))
    })
  }
  function filterBy(id: string) {
    const destination = id === 'all' ? 'archive' : 'archive/' + id
    history.replaceState({}, '', '#' + destination)
    setRoute(destination)
  }
  function explore() {
    chapter.current?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
    })
  }
  const show: Open = (photo, el, group = data.photos, autoplay = false) => {
    source.current = el
    if (!autoplay) el.style.viewTransitionName = 'selected'
    history.replaceState({ ...history.state, returnY: window.scrollY }, '')
    history.pushState({ originPage: route, prints: group.map((p) => p.id) }, '', '#photo/' + photo.id)
    change(() => {
      el.style.viewTransitionName = ''
      setViewer({ photo, group, autoplay })
    })
  }
  function visit(photo: Print) {
    const group = viewer?.group.includes(photo) ? viewer.group : data.photos
    history.replaceState({ ...history.state, prints: group.map((p) => p.id) }, '', '#photo/' + photo.id)
    setViewer({ photo, group, autoplay: false })
  }
  function close() {
    const returnToParent = history.state?.originPage
    change(() => {
      if (source.current && !viewer?.autoplay) {
        const el = source.current
        el.style.viewTransitionName = 'selected'
        setTimeout(() => {
          el.style.viewTransitionName = ''
        }, 650)
      }
      setViewer(null)
      if (returnToParent) history.back()
      else history.replaceState({}, '', '#' + route)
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
  const plate=byId.get(entry) || current
  const hasDemo = data.photos.some(demo)
  return (
    <div className="exhibition" style={{ '--accent': current?.accent || '#ff945d' } as CSSProperties}>
      <a className="skip" href="#content">
        Skip navigation
      </a>
      <Header page={page} go={go} savedCount={saved.length} />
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
                      setQuery('')
                      go('archive/' + world)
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
              <Anatomy p={current} key={current.id} go={go}/>
              <Pairings data={data} open={show} collection={world} />
            </>
          ) : (
            <div className="inner">
              <h1>Between exhibitions</h1>
              <button className="text-link" onClick={() => go('contact')}>
                Contact Shreyansh
              </button>
            </div>
          ))}
        {page==='print' && plate && <PrintRoom p={plate} data={data} go={go}/>}
        {page==='anatomy' && plate && <Anatomy p={plate} go={go} key={plate.id}/>}
        {page === 'archive' && (
          <Archive
            data={data}
            filter={filter}
            setFilter={filterBy}
            open={show}
            saved={saved}
            toggle={toggle}
            query={query}
            setQuery={setQuery}
          />
        )}
        {page === 'journal' && <Journal data={data} entry={entry} go={go} open={show} />}
        {page === 'journal' && !entry && <Pairings data={data} open={show} />}
        {page === 'about' && <About data={data} go={go} open={show} />}
        {page === 'contact' && <Contact data={data} print={byId.get(entry)} spec={specification(route)} key={route} />}
      </main>
      <footer>
        <button className="footer-brand" onClick={() => go('exhibition')}>
          Shreyansh Kumar Singh
        </button>
        {hasDemo && <small>Images marked “AI demo” are generated placeholders.</small>}
        <button className="text-link" onClick={() => go(page === 'contact' ? 'exhibition' : 'contact')}>
          {page === 'contact' ? 'Return to exhibition' : 'Get in touch'}
        </button>
      </footer>
      {viewer && (
        <Viewer
          {...viewer}
          data={data}
          close={close}
          visit={visit}
          go={go}
          saved={saved.includes(viewer.photo.id)}
          toggle={toggle}
          volatile={volatile}
        />
      )}
    </div>
  )
}
