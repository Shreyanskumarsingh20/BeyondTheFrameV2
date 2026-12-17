import { demo, type Catalog, type Collection, type Print } from '@/lib/catalog'

// Keep the actual demo objects so undo also restores unsaved edits.
export function splitDemos(photos: Print[]) {
  return {
    kept: photos.filter(p => !demo(p)),
    removed: photos.flatMap((photo, index) => demo(photo) ? [{ photo, index }] : []),
  }
}

export type Removed = ReturnType<typeof splitDemos>['removed']

export function restoreDemos(photos: Print[], removed: Removed) {
  const restored = photos.slice()
  for (const { index, photo } of removed) restored.splice(index, 0, photo)
  return restored
}

// Defer unlinking until save. Undo never has to revert journal edits.
export function finalizeRemoval(data: Catalog, removed: Removed): Catalog {
  if (!removed.length) return data
  const ids = new Set(removed.map(({ photo }) => photo.id))
  const journal = data.journal.map(entry => {
    const prints = entry.prints.filter(id => !ids.has(id))
    if (prints.length === entry.prints.length) return entry
    const minimum = entry.kind.trim().toLowerCase() === 'diptych' ? 2 : 1
    return { ...entry, prints, published: entry.published && prints.length >= minimum }
  })
  return { ...data, journal }
}

export function supported(file: File) {
  return /^image\/(jpeg|png|webp|avif)$/i.test(file.type) ||
    (!file.type && /\.(jpe?g|png|webp|avif)$/i.test(file.name))
}

export function destination(file: File, collections: Collection[], fallback: string) {
  const parts = file.webkitRelativePath?.split('/') ?? []
  if (parts.length < 3) return fallback
  const folder = parts[1].trim().toLowerCase()
  const matches = collections.filter(c => [c.id, c.name, c.title].some(
    value => value.trim().toLowerCase() === folder
  ))
  return matches.length === 1 ? matches[0].id : fallback
}

export function titleFromFile(file: File) {
  return file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 200) || 'Untitled'
}
