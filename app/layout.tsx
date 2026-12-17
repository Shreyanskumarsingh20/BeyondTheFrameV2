import type { Metadata } from 'next'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource-variable/dm-sans/index.css'
import './globals.css'
import './opening.css'

export const metadata: Metadata = {
  title: 'Beyond the Frame — Shreyansh Kumar Singh',
  description:
    'Some moments are seen. Others are felt. Explore the photography portfolio, archive and visual journal of Shreyansh Kumar Singh.',
  icons: { icon: '/favicon.svg' },
  openGraph: {
    title: 'Beyond the Frame — Shreyansh Kumar Singh',
    type: 'website',
    description: 'A photography exhibition, archive and visual journal.',
  },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {children}
      </body>
    </html>
  )
}
