import { getDb } from '@/db'
import { inquiries } from '@/db/schema'
import { failure, sameOrigin } from '@/lib/store'
import { inquirySchema } from '@/lib/validate'
export async function POST(req: Request) {
  if (!sameOrigin(req)) return failure('Please use the inquiry form.', 403)
  if (
    !req.headers.get('content-type')?.startsWith('application/json') ||
    Number(req.headers.get('content-length')) > 20000
  )
    return failure('Invalid request.')
  const result = inquirySchema.safeParse(await req.json().catch(() => null))
  if (!result.success)
    return failure('Check your email and include a message of at least five characters.')
  const { name, email, message, subject } = result.data
  await getDb()
    .insert(inquiries)
    .values({ id: crypto.randomUUID(), received: Date.now(), name, email, message, subject })
  return Response.json({ ok: true }, { status: 201 })
}
