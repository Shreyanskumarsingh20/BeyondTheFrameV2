'use client'

import { useMemo, useRef, type CSSProperties } from 'react'
import { Bookmark, Play, Search, X } from 'lucide-react'
import { demo, type Catalog, type Print } from '@/lib/catalog'
import { Picture, type Open } from './prints'

type ArchiveProps = {
  data: Catalog
  open: Open
  filter: string
  setFilter: (id: string) => void
  saved: string[]
  toggle: (p: Print) => void
  query: string
  setQuery: (q: string) => void
}

function normalize(text: string) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
}

export function Archive({
  data,
  open,
  filter,
  setFilter,
  saved,
  toggle,
  query,
  setQuery,
}: ArchiveProps) {
  const input = useRef<HTMLInputElement>(null)
  const bookmarks = useRef<HTMLButtonElement>(null)
  const index = useMemo(() => {
    const collections = new Map(data.collections.map((c) => [c.id, c]))
    return new Map(
      data.photos.map((p) => {
        const c = collections.get(p.collection)
        const words = [p.title, p.alt, p.story, c?.name, c?.title, ...Object.values(p.metadata)]
        return [p.id, { photo: p, text: normalize(words.join(' ')) }]
      }),
    )
  }, [data])

  const selected = saved.flatMap((id) => index.get(id)?.photo ?? [])
  const savedOnly = filter === 'saved'
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  const photos = (savedOnly ? selected : data.photos).filter(
    (p) =>
      (savedOnly || filter === 'all' || p.collection === filter) &&
      terms.every((term) => index.get(p.id)?.text.includes(term)),
  )
  const emptySelection = savedOnly && !selected.length
  const single = photos.length === 1

  function clearSearch() {
    setQuery('')
    input.current?.focus()
  }

  return (
    <section className="inner archive" aria-labelledby="archive-title">
      <p className="eyebrow">Photographs</p>
      <div className="archive-head">
        <h1 id="archive-title">
          Archive{' '}
          <sup aria-live="polite" aria-atomic="true">
            {photos.length}
          </sup>
        </h1>
        <div className="archive-tools">
          {photos.length > 1 && (
            <button
              className="archive-play"
              onClick={(event) => open(photos[0], event.currentTarget, photos, true)}
            >
              <Play size={15} fill="currentColor" aria-hidden="true" />
              Play selection
            </button>
          )}
          <div className="archive-search" role="search">
            <Search size={18} strokeWidth={1.5} aria-hidden="true" />
            <input
              ref={input}
              type="search"
              placeholder="Search archive"
              aria-label="Search photographs"
              aria-controls="archive-results"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') clearSearch()
              }}
            />
            {query && (
              <button className="icon" aria-label="Clear search" onClick={clearSearch}>
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="categories" role="group" aria-label="Filter photographs">
        <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          All work
        </button>
        {data.collections.map((c) => (
          <button key={c.id} aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>
            {c.name}
          </button>
        ))}
        <button
          ref={bookmarks}
          className="archive-saved"
          aria-pressed={savedOnly}
          onClick={() => setFilter('saved')}
        >
          <Bookmark size={15} aria-hidden="true" /> Saved <span>{selected.length}</span>
        </button>
      </div>

      <div id="archive-results">
        {savedOnly && selected.length > 0 && (
          <p className="archive-note">Saved in this browser, in the order you chose them.</p>
        )}
        {photos.length ? (
          <div className="archive-sheet" key={filter} data-count={Math.min(3, photos.length)}>
            {photos.map((p) => {
              const marked = saved.includes(p.id)
              return (
                <figure
                  className="archive-print"
                  key={p.id}
                  style={{ '--ratio': p.width / p.height } as CSSProperties}
                >
                  <button
                    className="tile"
                    aria-label={'Open ' + p.title}
                    onClick={(event) => open(p, event.currentTarget, photos)}
                  >
                    <Picture
                      p={p}
                      sizes={
                        single
                          ? '80vw'
                          : '(max-width:900px) 46vw, ' + (photos.length === 2 ? '43vw' : '30vw')
                      }
                    />
                  </button>
                  <figcaption>
                    <div>
                      {p.title}
                      {demo(p) && <small>AI demo</small>}
                    </div>
                    <button
                      className="archive-bookmark icon"
                      aria-label={marked ? 'Remove ' + p.title + ' from saved' : 'Save ' + p.title}
                      aria-pressed={marked}
                      title={marked ? 'Remove from saved' : 'Save photograph'}
                      onClick={(event) => {
                        if (savedOnly && marked && event.currentTarget.matches(':focus-visible')) {
                          bookmarks.current?.focus()
                        }
                        toggle(p)
                      }}
                    >
                      <Bookmark fill={marked ? 'currentColor' : 'none'} aria-hidden="true" />
                    </button>
                  </figcaption>
                </figure>
              )
            })}
          </div>
        ) : (
          <div className="archive-empty">
            <h2>{emptySelection ? 'No saved photographs yet' : 'No matching photographs'}</h2>
            {emptySelection && <p>Use the bookmark beside a title to save it in this browser.</p>}
            <button
              className="text-link"
              onClick={() => {
                clearSearch()
                setFilter('all')
              }}
            >
              Browse all work
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
