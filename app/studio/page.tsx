import { desc } from 'drizzle-orm'
import Link from 'next/link'
import { getDb } from '@/db'
import { inquiries } from '@/db/schema'
import { catalog, owner } from '@/lib/store'
import { getChatGPTUser, chatGPTSignInPath } from '../chatgpt-auth'
import Editor from './editor'
import './studio.css'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Photographer’s studio', robots: { index: false, follow: false } }
export default async function Studio() {
  if (!(await owner())) {
    const signedIn = await getChatGPTUser()
    return (
      <main className="studio studio-lock">
        <small>Private curator access</small>
        <h1>Photographer’s studio</h1><p>Upload collections, annotate photographs and review print inquiries.</p>
        {signedIn ? (
          <p>Only the owner can access this space.</p>
        ) : (
          <a href={chatGPTSignInPath('/studio')} target="_top" className="text-link">
            Sign in with ChatGPT
          </a>
        )}
        <p>
          <Link href="/" className="text-link">
            Return to the exhibition
          </Link>
        </p>
      </main>
    )
  }
  const { data, revision } = await catalog()
  const mail = await getDb().select().from(inquiries).orderBy(desc(inquiries.received)).all()
  return <Editor initial={data} revision={revision} mail={mail} />
}
