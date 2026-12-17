export const styles = [
  'landscape',
  'street',
  'portrait',
  'wildlife',
  'architecture',
  'story',
  'experimental',
] as const
export type Style = (typeof styles)[number]
export type Collection = {
  id: string
  name: string
  title: string
  introduction: string
  style: Style
  published: boolean
}

export const fields = {
  location: 'Location',
  date: 'Capture date',
  camera: 'Camera',
  lens: 'Lens',
  focal: 'Focal length',
  aperture: 'Aperture',
  speed: 'Shutter speed',
  iso: 'ISO',
}
export type Metadata = Partial<Record<keyof typeof fields, string>>
export type Layer = { x:number; y:number; title:string; note:string }
export type Print = {
  layers?:Layer[]
  id: string
  title: string
  collection: string
  alt: string
  story: string
  featured: boolean
  accent: string
  x: number
  y: number
  width: number
  height: number
  metadata: Metadata
}
export type Entry = {
  id: string
  title: string
  kind: string
  prints: string[]
  body: string
  published: boolean
}
export type Catalog = {
  collections: Collection[]
  photos: Print[]
  journal: Entry[]
  artist: string
  contact: { email: string; instagram: string; other: string }
}
export type Inquiry = {
  id: string
  name: string
  email: string
  subject: string
  message: string
  received: number
}
export const subjects = [
  'Photography commission',
  'Creative collaboration',
  'Portrait session',
  'Editorial opportunity',
  'Brand photography',
  'Print inquiry',
  'Other',
] as const
export const demoIds = [
  'summit',
  'crossing',
  'gaze',
  'tiger',
  'angles',
  'ferry',
  'trace',
  'shore',
  'cycle',
  'silver',
  'herd',
  'curve',
  'nets',
  'ember',
]
export const demo = (p: Print) => demoIds.includes(p.id)
export function path(p: Print, size: 'sm' | 'md' | 'full' = 'full', ext = 'webp') {
  return demo(p) ? '/images/' + p.id + '-' + size + '.' + ext : '/api/image/' + p.id + '/' + size
}
export const formatted = (n: number) => String(n).padStart(2, '0')
export function move<T>(a: T[], i: number, step: number) {
  const b = a.slice()
  const [item] = b.splice(i, 1)
  b.splice(i + step, 0, item)
  return b
}
export function published(c: Catalog): Catalog {
  const collections = c.collections.filter(
    (g) => g.published && c.photos.some((p) => p.collection === g.id),
  )
  const photos = c.photos.filter((p) => collections.some((g) => g.id === p.collection))
  const journal = c.journal
    .filter((e) => e.published)
    .map((e) => ({ ...e, prints: e.prints.filter((id) => photos.some((p) => p.id === id)) }))
    .filter((e) => e.prints.length)
  return { ...c, collections, photos, journal }
}
