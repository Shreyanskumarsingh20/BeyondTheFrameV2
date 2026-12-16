'use client'

import { useState, type CSSProperties } from 'react'
import { Contrast } from 'lucide-react'
import { demo, formatted, type Catalog, type Print } from '@/lib/catalog'
import { Picture, useSwipe, type Open } from './prints'

type Pair = {
  id: string
  title: string
  body: string
  prints: [Print, Print]
}

// Each note describes the two specific images. Never substitute a replacement
// photograph for a missing demo, even if it occupies the same editorial slot.
const studies = [
  {
    prints: ['summit', 'trace'],
    title: 'A little red',
    body: 'A red jacket pins a figure to a ridge. In the street, a coat comes apart at the edges. Take away the colour. Which figure takes longer to find?',
  },
  {
    prints: ['gaze', 'tiger'],
    title: 'Looking back',
    body: 'A blade of light crosses an eyelid. A blade of grass crosses a stripe. Which gaze did you meet first?',
  },
  {
    prints: ['angles', 'crossing'],
    title: 'Where the light falls',
    body: 'Follow the diagonal down the wall. In one frame it meets the steps. In the other, a stranger walks through it.',
  },
  {
    prints: ['ferry', 'ember'],
    title: 'A path across water',
    body: 'The boat cuts across a column of gold. Move close enough and the column breaks into a hundred little waves.',
  },
  {
    prints: ['curve', 'shore'],
    title: 'The long way round',
    body: 'Concrete curls around an opening. Foam turns around a rock. Trace either line with a finger and see where it lets you go.',
  },
] as const

export function pairsFor(data: Catalog): Pair[] {
  const visible = new Set(data.collections.filter((c) => c.published).map((c) => c.id))
  const photos = new Map(data.photos.filter((p) => visible.has(p.collection)).map((p) => [p.id, p]))
  const pairs: Pair[] = []

  for (const entry of data.journal) {
    if (!entry.published || entry.kind.trim().toLowerCase() !== 'diptych') continue
    const ids = [...new Set(entry.prints.filter((id) => photos.has(id)))]
    if (ids.length !== 2) continue
    pairs.push({
      id: entry.id,
      title: entry.title,
      body: entry.body,
      prints: [photos.get(ids[0])!, photos.get(ids[1])!],
    })
  }
  for (const { title, body, prints } of studies) {
    const left = photos.get(prints[0])
    const right = photos.get(prints[1])
    if (left && right) {
      pairs.push({ id: 'study-' + left.id, title, body, prints: [left, right] })
    }
  }
  return pairs
}

export function Pairings({
  data,
  open,
  collection,
}: {
  data: Catalog
  open: Open
  collection?: string
}) {
  const pairs = pairsFor(data)
  if (!pairs.length) return null
  const first = pairs.findIndex((pair) => pair.prints.some((p) => p.collection === collection))
  return <Spread key={collection} pairs={pairs} start={Math.max(0, first)} open={open} />
}

function Spread({ pairs, start, open }: { pairs: Pair[]; start: number; open: Open }) {
  const [index, setIndex] = useState(start)
  const [mono, setMono] = useState(false)
  const at = index % pairs.length
  const pair = pairs[at]
  const [left, right] = pair.prints
  const upright = pair.prints.every((p) => p.height > p.width)
  function turn(direction: number) {
    setMono(false)
    setIndex((i) => (i + direction + pairs.length) % pairs.length)
  }

  const gesture = useSwipe(turn)
  function print(p: Print) {
    return (
      <figure className="pair-print" style={{ '--ratio': p.width / p.height } as CSSProperties}>
        <button
          type="button"
          aria-label={'Open ' + p.title + (demo(p) ? ' · AI demo' : '')}
          onClick={(e) => open(p, e.currentTarget, pair.prints)}
        >
          <Picture p={p} sizes={upright ? '42vw' : '(max-width: 700px) 88vw, 48vw'} />
        </button>
        <figcaption>
          {p.title}
          {demo(p) && <small>AI demo</small>}
        </figcaption>
      </figure>
    )
  }

  return (
    <section className="pairings" aria-label="In conversation" aria-roledescription="carousel">
      <div className="pair-bar">
        <span className="pair-label">In conversation</span>
        {pairs.length > 1 && (
          <div className="pair-controls">
            <button type="button" aria-label="Previous pairing" onClick={() => turn(-1)}>
              Previous
            </button>
            <span aria-hidden="true">
              {formatted(at + 1)} <i>/</i> {formatted(pairs.length)}
            </span>
            <button type="button" aria-label="Next pairing" onClick={() => turn(1)}>
              Next
            </button>
          </div>
        )}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div
          className={'pair-spread' + (upright ? ' upright' : '') + (mono ? ' mono' : '')}
          key={pair.id}
          role="group"
          aria-label={'Pairing ' + (at + 1) + ' of ' + pairs.length}
          {...(pairs.length > 1 ? gesture : {})}
        >
          <h2>{pair.title}</h2>
          {print(left)}
          {print(right)}
          <div className="pair-note">
            <p>{pair.body}</p>
            <button
              type="button"
              className="proof"
              aria-pressed={mono}
              aria-label="Black and white preview"
              onClick={() => setMono(!mono)}
            >
              <Contrast aria-hidden="true" size={17} />
              {mono ? 'Restore colour' : 'View in black and white'}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
