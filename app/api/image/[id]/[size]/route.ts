import { env } from 'cloudflare:workers'
import { catalog, owner } from '@/lib/store'
import { published } from '@/lib/catalog'

export async function GET(_req: Request, context: { params: Promise<{ id: string; size: string }> }) {
  const { id, size } = await context.params
  const missing = () => new Response(null, { status: 404 })
  if (!/^[a-f0-9-]{36}$/.test(id) || !['sm', 'md', 'full'].includes(size)) return missing()
  const c = await catalog()
  if (!published(c.data).photos.some((p) => p.id === id) && !(await owner())) return missing()
  const obj = await env.BUCKET?.get(id + '/' + size)
  if (!obj) return missing()
  return new Response(obj.body as unknown as ReadableStream, {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, no-cache',
      'X-Content-Type-Options': 'nosniff',
      ETag: obj.httpEtag,
    },
  })
}
