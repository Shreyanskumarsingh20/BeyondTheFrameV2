import { titleFromFile } from './batch'
import type { Print, Metadata } from '@/lib/catalog'

async function metadata(file: File) {
  const result: Metadata = {}
  try {
    const { parse } = await import('exifr')
    const raw = await parse(file, {
      gps: false,
      pick: [
        'Make',
        'Model',
        'LensModel',
        'DateTimeOriginal',
        'FocalLength',
        'FNumber',
        'ExposureTime',
        'ISO',
      ],
    })
    if (!raw) return result
    if (raw.Model)
      result.camera =
        raw.Make && !raw.Model.toLowerCase().startsWith(raw.Make.toLowerCase())
          ? raw.Make + ' ' + raw.Model
          : raw.Model
    if (raw.LensModel) result.lens = raw.LensModel
    if (raw.FocalLength) result.focal = raw.FocalLength + ' mm'
    if (raw.FNumber) result.aperture = 'f/' + raw.FNumber
    if (raw.ISO) result.iso = String(raw.ISO)
    if (raw.ExposureTime) {
      const s = Number(raw.ExposureTime)
      result.speed = s < 1 ? '1/' + Math.round(1 / s) + ' s' : s + ' s'
    }
    if (raw.DateTimeOriginal instanceof Date)
      result.date = raw.DateTimeOriginal.toLocaleDateString('en-CA')
  } catch {
    /* Images without readable EXIF remain editable. */
  }
  return result
}

export async function upload(file: File, collection: string): Promise<Print> {
  if (file.size > 45 * 1024 * 1024) throw Error('Choose a photo smaller than 45 MB.')
  const image = await createImageBitmap(file)
  const { width, height } = image
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Image processing unavailable in this browser.')
  const form = new FormData()
  let accent = '#ffaa77'
  try {
    for (const [key, w] of [
      ['sm', 256],
      ['md', 1200],
      ['full', width],
    ] as const) {
      canvas.width = Math.min(width, w)
      canvas.height = Math.round((canvas.width * height) / width)
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      if (key === 'sm') {
        const rgb = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        let best = 0
        for (let i = 0; i < rgb.length; i += 48) {
          const a = [rgb[i], rgb[i + 1], rgb[i + 2]]
          const max = Math.max(...a)
          const score = max - Math.min(...a) + max * 0.25
          if (score <= best) continue
          best = score
          accent = '#' + a.map((c) => Math.round(105 + c * 0.58).toString(16)).join('')
        }
      }
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', key === 'full' ? 0.96 : 0.84),
      )
      if (!blob || blob.type !== 'image/webp' || blob.size > 28 * 1024 * 1024)
        throw Error(
          'Could not prepare this file. Try a smaller image in a browser that supports WebP export.',
        )
      form.append(key, blob, key + '.webp')
    }
  } finally {
    image.close()
    canvas.width = 0
  }
  const res = await fetch('/api/studio', { method: 'POST', body: form })
  const response = (await res.json()) as { id: string; error?: string }
  if (!res.ok || !response.id) throw Error(response.error || 'Upload failed.')
  return {
    id: response.id,
    width,
    height,
    collection,
    title: titleFromFile(file),
    alt: '',
    featured: false,
    story: '',
    x: 50,
    y: 50,
    accent,
    metadata: await metadata(file),
  }
}
