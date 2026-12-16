'use client'
import { useState, type FormEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import { type Catalog, demo, subjects } from '@/lib/catalog'
import { Picture, Tile, type Open } from './prints'

type Section = { data: Catalog; open: Open }
type Navigate = { go: (route: string) => void }
export function Archive({
  data,
  open,
  filter,
  setFilter,
}: Section & { filter: string; setFilter: (id: string) => void }) {
  const photos = filter === 'all' ? data.photos : data.photos.filter((p) => p.collection === filter)
  return (
    <section className="inner archive">
      <p className="eyebrow">Photographs</p>
      <h1>
        Archive <sup>{photos.length}</sup>
      </h1>
      <div className="categories">
        <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          All work
        </button>
        {data.collections.map((c) => (
          <button key={c.id} aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      <div className="contact-sheet" key={filter}>
        {photos.map((p) => (
          <Tile key={p.id} photo={p} open={open} group={photos} sizes="(max-width:700px) 48vw, 33vw" />
        ))}
      </div>
    </section>
  )
}
export function Journal({ data, entry, open, go }: Section & Navigate & { entry: string }) {
  const essay = data.journal.find((e) => e.id === entry)
  if (!essay)
    return (
      <section className="inner journal">
        <p className="eyebrow">Words and photographs</p>
        <h1>
          Visual <em>Journal</em>
        </h1>
        {data.journal.length === 0 && <p>There are no published entries yet.</p>}
        {data.journal.map((e) => {
          const cover = data.photos.find((p) => p.id === e.prints[0])!
          return (
            <button className="feature" key={e.id} onClick={() => go('journal/' + e.id)}>
              <Picture p={cover} sizes="(max-width:700px) 100vw, 46vw" />
              <span>
                <span className="eyebrow">
                  {e.kind}
                  {demo(cover) ? ' · AI demo' : ''}
                </span>
                <span className="feature-title">{e.title}</span>
                <span className="deck">{e.body.split('\n')[0]}</span>
                <span className="text-link">Read entry</span>
              </span>
            </button>
          )
        })}
      </section>
    )
  const group = essay.prints.map((id) => data.photos.find((p) => p.id === id)!)
  const paragraphs = essay.body.split(/\n+/).filter(Boolean)
  return (
    <article className="inner essay">
      <button className="text-link" onClick={() => go('journal')}>
        All journal entries
      </button>
      <p className="eyebrow">{essay.kind}</p>
      <h1>{essay.title}</h1>
      {Array.from({ length: Math.max(group.length, paragraphs.length) }, (_, i) => (
        <div key={i}>
          {group[i] && <Tile photo={group[i]} open={open} group={group} />}
          {paragraphs[i] && <p>{paragraphs[i]}</p>}
        </div>
      ))}
      <button className="text-link" onClick={() => go('journal')}>
        Return to journal
      </button>
    </article>
  )
}
export function About({ data, go, open }: Section & Navigate) {
  const image = data.photos.find((p) => p.id === 'cycle') ?? data.photos[0]
  return (
    <section className="inner about">
      <div>
        <p className="eyebrow">Shreyansh Kumar Singh</p>
        <h1>
          Behind <em>the Lens</em>
        </h1>
        {data.artist
          .split(/\n+/)
          .filter(Boolean)
          .map((p, i) => (
            <p className="prose" key={i}>
              {p}
            </p>
          ))}
        <button className="text-link" onClick={() => go('journal')}>
          Read the visual journal
        </button>
      </div>
      {image && <Tile photo={image} open={open} />}
    </section>
  )
}
export function Contact({ data }: { data: Catalog }) {
  const { contact } = data
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'sending') return
    setState('sending')
    setError('')
    const values = Object.fromEntries(new FormData(e.currentTarget))
    try {
      const res = await fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      })
      if (res.status !== 201)
        throw Error(
          ((await res.json()) as { error?: string }).error || 'Unable to send. Please try again.',
        )
      setState('sent')
    } catch (e) {
      setState('idle')
      setError(e instanceof Error ? e.message : 'Check your connection and try again.')
    }
  }
  return (
    <section className="inner contact">
      <div>
        <p className="eyebrow">Contact</p>
        <h1>
          Let’s create something <em>worth remembering.</em>
        </h1>
        <div className="social">
          {contact.email && (
            <a className="text-link" href={'mailto:' + contact.email}>
              {contact.email}
            </a>
          )}
          {contact.instagram && (
            <a className="text-link" href={contact.instagram}>
              Instagram
            </a>
          )}
          {contact.other && (
            <a className="text-link" href={contact.other}>
              {new URL(contact.other).hostname}
            </a>
          )}
        </div>
      </div>
      {state === 'sent' ? (
        <div role="status" className="thanks">
          <h2>Thank you.</h2>
          <p>Your inquiry is in Shreyansh’s inbox.</p>
          <button onClick={() => setState('idle')} className="text-link">
            Write another message
          </button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <label>
            Your name
            <input required autoComplete="name" maxLength={120} name="name" />
          </label>
          <label>
            Email address
            <input required type="email" autoComplete="email" maxLength={254} name="email" />
          </label>
          <label>
            What do you have in mind?
            <span className="select">
              <select required name="subject" defaultValue="">
                <option value="" disabled>
                  Choose an inquiry type
                </option>
                {subjects.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown size={18} />
            </span>
          </label>
          <input name="company_url" tabIndex={-1} autoComplete="off" hidden />
          <label>
            Message
            <textarea required minLength={5} maxLength={4000} name="message" rows={4} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="send" disabled={state === 'sending'}>
            {state === 'sending' ? 'Sending…' : 'Send inquiry'}
          </button>
        </form>
      )}
    </section>
  )
}
