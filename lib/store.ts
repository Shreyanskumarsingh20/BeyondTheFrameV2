import { env } from 'cloudflare:workers'
import { getDb } from '@/db'
import { exhibitions } from '@/db/schema'
import { getChatGPTUser } from '@/app/chatgpt-auth'
import { initial } from './seed'
import { type Catalog } from './catalog'

export async function catalog() {
  const found = await getDb().select().from(exhibitions).get()
  if (!found) return { revision: 0, data: initial }
  return { revision: found.revision, data: JSON.parse(found.content) as Catalog }
}
export async function owner() {
  const user = await getChatGPTUser()
  const email = (env as Cloudflare.Env & { STUDIO_OWNER?: string }).STUDIO_OWNER
  if (!user) return false
  if (email) return email === user.email.toLowerCase()
  return process.env.NODE_ENV === 'development' && user.userId === 'local_seedy'
}

export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  return (
    !!origin &&
    new URL(req.url).origin === origin &&
    (!req.headers.has('sec-fetch-site') || req.headers.get('sec-fetch-site') === 'same-origin')
  )
}
export const failure = (error: string, status = 400) => Response.json({ error }, { status })
