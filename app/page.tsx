import { catalog } from '@/lib/store'
import { published, path, demo } from '@/lib/catalog'
import { Opening } from './opening'
import Exhibition from './exhibition'

export const dynamic = 'force-dynamic'
export default async function Home() {
  const { data } = await catalog()
  const show = published(data)
  const cover = show.photos.find((p) => p.featured) ?? show.photos[0]
  const sequence = cover ? [cover] : []
  const categories = new Set(sequence.map(photo => photo.collection))
  for (const photo of show.photos) {
    if (sequence.length === 3) break
    if (!categories.has(photo.collection)) {
      sequence.push(photo)
      categories.add(photo.collection)
    }
  }
  for (const photo of show.photos) {
    if (sequence.length === 3) break
    if (!sequence.includes(photo)) sequence.push(photo)
  }
  return (
    <>
      {cover && (
        <link
          rel="preload"
          as="image"
          type={demo(cover) ? 'image/avif' : 'image/webp'}
          imageSrcSet={
            path(cover, 'md', demo(cover) ? 'avif' : 'webp') +
            ' ' +
            Math.min(cover.width, demo(cover) ? 900 : 1200) +
            'w, ' +
            path(cover, 'full', demo(cover) ? 'avif' : 'webp') +
            ' ' +
            cover.width +
            'w'
          }
          imageSizes="100vw"
          fetchPriority="high"
        />
      )}
      <Opening photos={sequence} />
      <Exhibition data={show} />
      <noscript>
        <style>{'.masthead,.console,.world,footer,.photo-credit{display:none!important}'}</style>
        <section className="inner">
          <h1>Archive</h1>
          <div className="contact-sheet">
            {show.photos.map((p) => (
              <a className="tile" key={p.id} href={path(p)}>
                <picture>
                  <img src={path(p, 'md')} alt={p.alt} loading="lazy" />
                </picture>
                <span>
                  {p.title}
                  {demo(p) ? ' · AI demo' : ''}
                </span>
              </a>
            ))}
          </div>
          {show.contact.email && <a href={'mailto:' + show.contact.email}>{show.contact.email}</a>}
        </section>
      </noscript>
    </>
  )
}
