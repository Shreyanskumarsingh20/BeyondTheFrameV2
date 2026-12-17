'use client'
import { useState, useEffect, type ChangeEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import {
  type Catalog,
  type Inquiry,
  type Print,
  type Collection,
  type Entry,
  type Style,
  fields,
  styles,
  move,
  demo,
  path,
} from '@/lib/catalog'
import { layers, labels } from '@/lib/studies'
import { upload } from './upload'

const tabs = ['Photographs', 'Collections', 'Journal', 'Profile', 'Inbox'] as const
function Field({
  label,
  value,
  update,
  area = false,
}: {
  label: string
  value: string
  update: (s: string) => void
  area?: boolean
}) {
  const props = {
    value,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(e.target.value),
  }
  return (
    <label>
      {label}
      {area ? <textarea {...props} rows={5} /> : <input {...props} />}
    </label>
  )
}
function Select({
  label,
  items,
  value,
  update,
}: {
  label: string
  items: { id: string; title: string }[]
  value: string
  update: (s: string) => void
}) {
  return (
    <label>
      {label}
      <span className="select">
        <select value={value} onChange={(e) => update(e.target.value)}>
          {items.map((item) => (
            <option value={item.id} key={item.id}>
              {item.title || 'Untitled'}
            </option>
          ))}
        </select>
        <ChevronDown size={17} />
      </span>
    </label>
  )
}
function Check({
  label,
  value,
  update,
}: {
  label: string
  value: boolean
  update: (s: boolean) => void
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={value} onChange={(e) => update(e.target.checked)} />
      {label}
    </label>
  )
}
function Order({ length, i, shift }: { length: number; i: number; shift: (by: number) => void }) {
  return (
    <div className="row">
      <button disabled={!i} onClick={() => shift(-1)}>
        Move earlier
      </button>
      <button disabled={i === length - 1} onClick={() => shift(1)}>
        Move later
      </button>
      <small>
        {i + 1} of {length}
      </small>
    </div>
  )
}
export default function Editor({
  initial,
  revision,
  mail,
}: {
  initial: Catalog
  revision: number
  mail: Inquiry[]
}) {
  const [data, set] = useState(initial)
  const [version, setVersion] = useState(revision)
  const [dirty, mark] = useState(false)
  const [status, say] = useState('')
  const [errors,report]=useState<string[]>([])
  const [layerIndex,pickLayer]=useState(0)
  const [busy, lock] = useState(false)
  const [tab, choose] = useState<(typeof tabs)[number]>(tabs[0])
  const [pid, select] = useState(data.photos[0]?.id)
  const [cid, group] = useState(data.collections[0]?.id)
  const [eid, edit] = useState(data.journal[0]?.id)
  const { photos, collections, journal, contact } = data
  const p = photos.find((a) => a.id === pid)
  const notes=labels.map((_,i)=>p && layers(p)[i] || {x:p?.x??50,y:p?.y??50,title:'',note:''})
  const note=notes[layerIndex]
  function annotate(change:Partial<typeof note>){
    print({layers:notes.map((n,i)=>i===layerIndex?{...n,...change}:n)})
  }
  const missing=photos.filter(item=>!item.alt.trim())
  useEffect(()=>{
    const strip=document.querySelector<HTMLElement>('.proof-strip')
    const selected=strip?.querySelector<HTMLElement>('[aria-pressed=true]')
    if(strip && selected)strip.scrollLeft+=selected.getBoundingClientRect().left-strip.getBoundingClientRect().left-strip.clientWidth/2+selected.clientWidth/2
  },[pid,tab])
  const c = collections.find((a) => a.id === cid)
  const e = journal.find((a) => a.id === eid)
  function patch(obj: Partial<Catalog>) {
    say('')
    mark(true)
    set({ ...data, ...obj })
  }
  function print(obj: Partial<Print>) {
    patch({ photos: photos.map((item) => (item === p ? { ...item, ...obj } : item)) })
  }
  function world(obj: Partial<Collection>) {
    patch({ collections: collections.map((item) => (item === c ? { ...item, ...obj } : item)) })
  }
  function entry(obj: Partial<Entry>) {
    patch({ journal: journal.map((item) => (item === e ? { ...item, ...obj } : item)) })
  }
  useEffect(() => {
    if (!dirty) return
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [dirty])
  async function save() {
    if(missing.length){
      choose('Photographs')
      select(missing[0].id)
      say('Add an image description for '+missing[0].title+' before saving.')
      return
    }
    lock(true)
    say('Saving…')
    try {
      const answer = await fetch('/api/studio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: version, data }),
      })
      const result = (await answer.json()) as { revision: number; error?: string }
      if (!answer.ok || !result.revision) throw Error(result.error || 'Could not save.')
      setVersion(result.revision)
      mark(false)
      say('Saved. Refresh the exhibition to see your changes.')
    } catch (error) {
      say(error instanceof Error ? error.message : 'Save failed. Try again.')
    } finally {
      lock(false)
    }
  }
  async function add(files:File[], replace=false) {
    if(!files.length||busy)return
    if(!replace && photos.length+files.length>1000){ say('This batch exceeds the 1,000 photograph limit.');return }
    lock(true)
    report([])
    const added: Print[]=[]
    const failed:string[]=[]
    try{
      for(const [i,file] of files.entries()){
        say('Preparing '+(i+1)+' of '+files.length+' · '+file.name)
        try{
          if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type))throw Error('Unsupported file type')
          added.push(await upload(file,replace && p?p.collection:cid))
        }catch(err){failed.push(file.name+' — '+(err instanceof Error?err.message:'Upload failed'))}
      }
      const item=added[0]
      if(item){
        if(replace && p){
          item.featured=p.featured
          patch({photos:photos.map(a=>a===p?item:a),journal:journal.map(j=>({...j,prints:j.prints.map(k=>k===pid?item.id:k)}))})
        }else patch({photos:[...photos,...added]})
        select(item.id)
      }
      report(failed)
      say(added.length+' of '+files.length+' uploaded. '+(item?'Review descriptions before saving.':'Check the files below.'))
    }finally{lock(false)}
  }
  function remove() {
    if (
      !confirm(
        'Remove this photograph from the exhibition and all journal entries? Entries left without photographs will also be removed.',
      )
    )
      return
    const list = photos.filter((a) => a !== p)
    patch({
      photos: list,
      journal: journal
        .map((j) => ({ ...j, prints: j.prints.filter((id) => id !== pid) }))
        .filter((j) => j.prints.length),
    })
    select(list[0]?.id)
  }
  const picker = (replace: boolean) => (
    <label className="pick">
      {replace ? 'Replace image' : 'Choose photographs'}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple={!replace}
        onChange={event=>{void add(Array.from(event.target.files||[]), replace);event.target.value=''}}
      />
    </label>
  )
  return (
    <main className="studio">
      <small>Private curator access　 /　 Studio</small>
      <div className="row">
        <h1>Photographer’s studio</h1>
        <a href="/" target="_blank" rel="noopener" className="text-link">
          View exhibition
        </a>
      </div>
      <div className="save">
        <span role="status">{status || (dirty ? 'Unsaved changes' : 'Owner access')}</span>
        <button className="send" disabled={!dirty || busy} onClick={save}>
          Save changes
        </button>
      </div>
      <fieldset disabled={busy}>
        <div className="categories">
          {tabs.map((t) => (
            <button key={t} onClick={() => choose(t)} aria-pressed={tab === t}>
              {t}
              {t === 'Inbox' ? ' (' + mail.length + ')' : ''}
            </button>
          ))}
        </div>
        {tab === 'Photographs' && (
          <>
            <div className="intake" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void add(Array.from(e.dataTransfer.files))}}>
              <div><small>01　 /　 Import</small><h2>Drop photographs here</h2>
              <p>JPEG, PNG, WebP or AVIF · up to 45 MB each. Full-size WebP copies keep the original dimensions. Available camera settings are imported automatically.</p></div>
              <div><Select label="Upload to collection" items={collections.map(g=>({id:g.id,title:g.name+(g.published?'':' · Draft')}))} value={cid} update={group}/>
              {picker(false)}</div>
            </div>
            {errors.map((error,i)=><p role="alert" key={i}>{error}</p>)}
            {!!missing.length && <p>{missing.length} missing descriptions · Select a marked photograph to review it.</p>}
            <div className="proof-strip">{photos.map(a=><button key={a.id} aria-label={a.title+(!a.alt.trim()?' needs description':'')} aria-pressed={pid===a.id} onClick={()=>select(a.id)}><img src={path(a,'sm')} loading="lazy" alt=""/>{!a.alt.trim()&&<b>!</b>}</button>)}</div>
            {p && (
              <div className="edit">
                <div>
                  <Select label="Photograph" items={photos} value={pid} update={select} />
                  <Order
                    length={photos.length}
                    i={photos.indexOf(p)}
                    shift={(n) => patch({ photos: move(photos, photos.indexOf(p), n) })}
                  />
                  <div>{picker(true)}</div>
                  <picture>
                    <img
                      className="preview"
                      src={path(p, 'md')}
                      alt={p.alt}
                      style={{ objectPosition: p.x + '% ' + p.y + '%' }}
                    />
                  </picture>
                  <small>
                    {demo(p) ? 'AI demo · ' : ''}
                    {p.width} × {p.height}
                  </small>
                  <Check
                    label="Feature on opening filmstrip"
                    value={p.featured}
                    update={(featured) => print({ featured })}
                  />
                  <p>
                    The first featured photograph opens the exhibition. If none are featured, all
                    published photographs appear.
                  </p>
                  <button
                    className="text-link"
                    onClick={() => {
                      const list = photos.filter((a) => a !== p)
                      patch({ photos: [{ ...p, featured: true }, ...list] })
                    }}
                  >
                    Make opening photograph
                  </button>
                  <label>
                    Horizontal focus
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={p.x}
                      onChange={(event) => print({ x: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    Vertical focus
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={p.y}
                      onChange={(event) => print({ y: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    Accent colour
                    <input
                      type="color"
                      value={p.accent}
                      onChange={(event) => print({ accent: event.target.value })}
                    />
                  </label>
                  <button className="text-link" onClick={remove}>
                    Remove from portfolio
                  </button>
                </div>
                <div>
                  <Select
                    label="Collection"
                    items={collections.map((g) => ({ id: g.id, title: g.name }))}
                    value={p.collection}
                    update={(collection) => print({ collection })}
                  />
                  <Field label="Title" value={p.title} update={(title) => print({ title })} />
                  <Field
                    label="Image description (required)"
                    value={p.alt}
                    update={(alt) => print({ alt })}
                  />
                  <Field
                    label="Caption or story"
                    area
                    value={p.story}
                    update={(story) => print({ story })}
                  />
                  <h2>Anatomy of a Capture</h2>
                  <p>Choose a layer and click the photograph to mark a detail. Only layers with a note appear in the exhibition.</p>
                  <div className="row">{labels.map((l,i)=><button key={l} aria-pressed={i===layerIndex} onClick={()=>pickLayer(i)}>{l}</button>)}</div>
                  <button className="marker-edit" aria-label="Place guide on photograph. Use arrow keys to adjust." onKeyDown={e=>{
                    if(!e.key.startsWith('Arrow'))return
                    e.preventDefault()
                    const clamp=(v:number)=>Math.max(0,Math.min(100,v))
                    annotate({x:clamp(note.x+Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')),y:clamp(note.y+Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'))})
                  }} onClick={e=>{
                    if(!e.detail)return
                    const r=e.currentTarget.getBoundingClientRect()
                    annotate({x:Math.round(100*(e.clientX-r.left)/r.width),y:Math.round(100*(e.clientY-r.top)/r.height)})
                  }}><img src={path(p,'md')} alt={p.alt}/><i style={{left:note.x+'%',top:note.y+'%'}}/></button>
                  <Field label={labels[layerIndex]+' heading'} value={note.title} update={title=>annotate({title})}/>
                  <Field label="Photographer’s note" area value={note.note} update={note=>annotate({note})}/>
                  <h2>Photograph details</h2>
                  {Object.entries(fields).map(([key, label]) => (
                    <Field
                      key={key}
                      label={label}
                      value={p.metadata[key as keyof typeof fields] ?? ''}
                      update={(s) => print({ metadata: { ...p.metadata, [key]: s } })}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
        {tab === 'Collections' && (
          <div className="edit">
            <div>
              <Select label="Edit collection" items={collections} value={cid} update={group} />
              <Order
                length={collections.length}
                i={collections.findIndex((g) => g.id === cid)}
                shift={(n) =>
                  patch({
                    collections: move(
                      collections,
                      collections.findIndex((g) => g.id === cid),
                      n,
                    ),
                  })
                }
              />
              <button
                className="text-link"
                onClick={() => {
                  const id = crypto.randomUUID()
                  patch({
                    collections: [
                      ...collections,
                      {
                        id,
                        name: 'New category',
                        title: 'Untitled collection',
                        introduction: '',
                        style: 'landscape',
                        published: false,
                      },
                    ],
                  })
                  group(id)
                }}
              >
                Add collection
              </button>
              <p>
                Publishing makes all photographs in a collection visible. Empty collections stay hidden.
              </p>
            </div>
            {c && (
              <div>
                <Check
                  label="Published"
                  value={c.published}
                  update={(published) => world({ published })}
                />
                <Field label="Category name" value={c.name} update={(name) => world({ name })} />
                <Field label="Collection title" value={c.title} update={(title) => world({ title })} />
                <Field
                  label="Introduction"
                  area
                  value={c.introduction}
                  update={(introduction) => world({ introduction })}
                />
                <Select
                  label="Layout and movement"
                  items={styles.map((id) => ({ id, title: id }))}
                  value={c.style}
                  update={(style) => world({ style: style as Style })}
                />
                {photos
                  .filter((a) => a.collection === cid)
                  .map((a) => (
                    <button
                      key={a.id}
                      className="text-link"
                      onClick={() => {
                        select(a.id)
                        choose('Photographs')
                      }}
                    >
                      {a.title}
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}
        {tab === 'Journal' && (
          <div className="edit">
            <div>
              {e && <Select label="Edit journal entry" items={journal} value={eid} update={edit} />}
              <button
                className="text-link"
                disabled={!photos.length}
                onClick={() => {
                  const id = crypto.randomUUID()
                  patch({
                    journal: [
                      {
                        id,
                        title: 'Untitled entry',
                        kind: 'Photo essay',
                        body: '',
                        prints: [photos[0].id],
                        published: false,
                      },
                      ...journal,
                    ],
                  })
                  edit(id)
                }}
              >
                New entry
              </button>
              <p>
                Separate paragraphs with a blank line. Photographs appear between them in selection
                order.
              </p>
              <p>
                For an “In conversation” spread, set the entry type to Diptych, select two photographs
                in order and write a short note about what connects them.
              </p>
            </div>
            {e && (
              <div>
                <Check
                  label="Published"
                  value={e.published}
                  update={(published) => entry({ published })}
                />
                <Field label="Title" value={e.title} update={(title) => entry({ title })} />
                <Field label="Type of entry" value={e.kind} update={(kind) => entry({ kind })} />
                {e.kind.trim().toLowerCase() === 'diptych' && e.prints.length !== 2 && (
                  <p role="status">
                    Choose exactly two published photographs for this spread to appear.
                  </p>
                )}
                <Field label="Text" area value={e.body} update={(body) => entry({ body })} />
                <h2>Include photographs</h2>
                {photos.map((a) => (
                  <Check
                    key={a.id}
                    label={(e.prints.includes(a.id) ? e.prints.indexOf(a.id) + 1 + '. ' : '') + a.title}
                    value={e.prints.includes(a.id)}
                    update={(checked) =>
                      entry({
                        prints: checked ? [...e.prints, a.id] : e.prints.filter((k) => k !== a.id),
                      })
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}
        {tab === 'Profile' && (
          <div className="edit">
            <div>
              <Field
                label="Artist statement"
                area
                value={data.artist}
                update={(artist) => patch({ artist })}
              />
            </div>
            <div>
              <p>These contact details will appear to visitors. Leave unused fields empty.</p>
              <Field
                label="Public email"
                value={contact.email}
                update={(email) => patch({ contact: { ...contact, email } })}
              />
              <Field
                label="Instagram profile (https)"
                value={contact.instagram}
                update={(instagram) => patch({ contact: { ...contact, instagram } })}
              />
              <Field
                label="Another social profile (https)"
                value={contact.other}
                update={(other) => patch({ contact: { ...contact, other } })}
              />
            </div>
          </div>
        )}
        {tab === 'Inbox' && (
          <section className="mail">
            {mail.length === 0 && <p>No inquiries yet.</p>}
            {mail.map((m) => (
              <article key={m.id}>
                <small>{new Date(m.received).toISOString().slice(0, 16).replace('T', ' ')} UTC</small>
                <h2>{m.subject}</h2>
                <p>{m.name}</p>
                <a className="text-link" href={'mailto:' + m.email}>
                  {m.email}
                </a>
                <p>{m.message}</p>
              </article>
            ))}
          </section>
        )}
      </fieldset>
    </main>
  )
}
