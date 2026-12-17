import { path, type Print } from '@/lib/catalog'

export function Opening({ photos }: { photos: Print[] }) {
  if (!photos.length) return null
  return (
    <>
      <div id="opening" className="opening" hidden>
        <div className="opening-frames" aria-hidden="true">
          {photos.map(photo => (
            <img key={photo.id} data-src={path(photo, 'md')} alt=""
              style={{ objectPosition: photo.x + '% ' + photo.y + '%' }} />
          ))}
        </div>
        <div className="opening-title">
          <p>Shreyansh Kumar Singh</p>
          <span>Beyond the Frame</span>
        </div>
        <button type="button" className="opening-skip">Skip intro <span aria-hidden="true">↗</span></button>
      </div>
      <script dangerouslySetInnerHTML={{ __html: `
        (() => {
          const opening = document.getElementById('opening')
          if (!opening || location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches) return
          try {
            if (sessionStorage.getItem('btf-opening')) return
            sessionStorage.setItem('btf-opening', 'seen')
          } catch { return }
          const frames = [...opening.querySelectorAll('img')]
          const skip = opening.querySelector('button')
          const timers = []
          let active = true
          const finish = (moveFocus = false) => {
            if (!active) return
            active = false
            const focusWasInside = opening.contains(document.activeElement)
            delete document.documentElement.dataset.opening
            window.removeEventListener('keydown', key)
            window.removeEventListener('wheel', scroll)
            timers.forEach(clearTimeout)
            opening.hidden = true
            if (moveFocus || focusWasInside) document.getElementById('content')?.focus({preventScroll:true})
          }
          const key = event => {
            if (event.key === 'Escape') { event.preventDefault(); finish(true) }
            else if (event.key === 'Tab') {
              event.preventDefault()
              skip.focus()
            }
          }
          const scroll = () => finish()
          skip.addEventListener('click', () => finish(true))
          window.addEventListener('keydown', key)
          window.addEventListener('wheel', scroll, {passive:true, once:true})
          frames.forEach(frame => { frame.src = frame.dataset.src })
          opening.hidden = false
          document.documentElement.dataset.opening = 'true'
          let current = -1
          frames.forEach((frame, index) => {
            timers.push(setTimeout(() => {
              frame.decode().then(() => {
                if (!active || index <= current) return
                if (current >= 0) frames[current].classList.remove('opening-visible')
                frame.classList.add('opening-visible')
                current = index
              }).catch(() => {})
            }, index * 1050))
          })
          const duration = Math.max(1800, frames.length * 1050 + 300)
          timers.push(setTimeout(() => opening.classList.add('opening-exit'), duration - 420))
          timers.push(setTimeout(finish, duration))
        })()
      ` }} />
    </>
  )
}
