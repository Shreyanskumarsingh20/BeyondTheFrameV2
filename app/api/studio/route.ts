import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { getDb } from '@/db'
import { exhibitions } from '@/db/schema'
import { owner, failure, sameOrigin } from '@/lib/store'
import { updateSchema } from '@/lib/validate'

export async function PUT(req: Request) {
  if (!sameOrigin(req) || !(await owner())) return failure('Access denied.', 403)
  const body = await req.text()
  if (body.length > 1300000) return failure('Reduce the amount of text before saving.', 413)
  const parsed = updateSchema.safeParse(
    await Promise.resolve(body)
      .then(JSON.parse)
      .catch(() => null),
  )
  if (!parsed.success)
    return failure(
      'Check ' +
        (parsed.error.issues[0]?.path.join(' / ') || 'your entry') +
        '. ' +
        parsed.error.issues[0]?.message,
    )
  const { revision, data } = parsed.data
  const row = { id: 1, revision: revision + 1, content: JSON.stringify(data) }
  const saved = await getDb()
    .insert(exhibitions)
    .values(row)
    .onConflictDoUpdate({
      target: exhibitions.id,
      set: row,
      setWhere: eq(exhibitions.revision, revision),
    })
    .returning({ revision: exhibitions.revision })
    .get()
  if (!saved)
    return failure(
      'The portfolio has been updated in another window. Refresh before making more edits.',
      409,
    )
  return Response.json(saved)
}

export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await owner())) return failure('Access denied.', 403)
  if (!env.BUCKET) return failure('Storage unavailable.', 503)
  if (Number(req.headers.get('content-length')) > 32 * 1024 * 1024)
    return failure('Use a smaller file.', 413)
  const form = await req.formData()
  const id = crypto.randomUUID()
  for (const key of ['sm', 'md', 'full']) {
    const file = form.get(key)
    if (!file || typeof file === 'string' || file.size > 28 * 1024 * 1024)
      return failure('Expected WebP under 28 MB.')
    const head = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()))
    if (!head.startsWith('RIFF') || !head.endsWith('WEBP')) return failure('Invalid photo.')
    await env.BUCKET.put(id + '/' + key, await file.arrayBuffer(), {
      httpMetadata: { contentType: 'image/webp' },
    })
  }
  return Response.json({ id })
}
