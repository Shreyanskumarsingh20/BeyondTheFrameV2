'use client'
import { useEffect, useState } from 'react'
import type { Print } from '@/lib/catalog'

const key = 'btf.saved.v1'
export function useLightbox(photos: Print[]) {
  const [saved, update] = useState<string[]>([])
  const [volatile, setVolatile] = useState(false)
  useEffect(() => {
    const available = new Set(photos.map((p) => p.id))
    function sync() {
      try {
        const raw = JSON.parse(localStorage.getItem(key) || '[]')
        if (Array.isArray(raw)) update([...new Set<string>(raw.filter((id) => available.has(id)))])
      } catch {
        setVolatile(true)
      }
    }
    const handle = requestAnimationFrame(sync)
    const storage = (e: StorageEvent) => {
      if (e.key === key || e.key === null) sync()
    }
    window.addEventListener('storage', storage)
    return () => {
      cancelAnimationFrame(handle)
      window.removeEventListener('storage', storage)
    }
  }, [photos])
  function toggle(p: Print) {
    const next = saved.includes(p.id) ? saved.filter((id) => id !== p.id) : [...saved, p.id]
    update(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      setVolatile(true)
    }
  }
  return { saved, toggle, volatile }
}
