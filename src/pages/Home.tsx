import { useEffect, useRef } from 'react'
import { AppIcon } from '../components/AppIcon'
import { AppStoreButton } from '../components/AppStoreButton'
import { SITE } from '../config/site'

export function Home() {
  const iconWrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = iconWrapRef.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let targetRx = 0
    let targetRy = 0
    let curRx = 0
    let curRy = 0
    let targetShiftX = 0
    let targetShiftY = 0
    let curShiftX = 0
    let curShiftY = 0
    let raf = 0

    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth * 0.45)))
      const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight * 0.45)))
      targetRy = nx * 3.2
      targetRx = -ny * 3.2
      targetShiftX = nx * 6
      targetShiftY = ny * 6
    }

    const onLeave = () => {
      targetRx = 0
      targetRy = 0
      targetShiftX = 0
      targetShiftY = 0
    }

    const tick = () => {
      curRx += (targetRx - curRx) * 0.08
      curRy += (targetRy - curRy) * 0.08
      curShiftX += (targetShiftX - curShiftX) * 0.08
      curShiftY += (targetShiftY - curShiftY) * 0.08
      el.style.transform = `perspective(960px) rotateX(${curRx.toFixed(2)}deg) rotateY(${curRy.toFixed(2)}deg)`
      el.style.setProperty('--tl-x', `${(6 + curShiftX).toFixed(1)}%`)
      el.style.setProperty('--tl-y', `${(6 + curShiftY).toFixed(1)}%`)
      el.style.setProperty('--br-x', `${(94 + curShiftX).toFixed(1)}%`)
      el.style.setProperty('--br-y', `${(94 + curShiftY).toFixed(1)}%`)
      raf = requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave, { passive: true })
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      el.style.transform = ''
    }
  }, [])

  return (
    <main className="home">
      <div ref={iconWrapRef} className="home__icon-stage">
        <AppIcon size="clamp(152px, 40vw, 224px)" arrive glass className="home__icon" />
      </div>
      <h1 className="home__name">Clause</h1>
      <p className="home__sentence">{SITE.sentence}</p>
      <div className="home__action">
        <AppStoreButton />
      </div>
    </main>
  )
}
