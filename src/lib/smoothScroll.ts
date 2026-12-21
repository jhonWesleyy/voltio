import Lenis from 'lenis'
import { gsap, ScrollTrigger, prefersReducedMotion } from './gsap'

let lenis: Lenis | null = null

/** Lenis dirigido pelo ticker do GSAP, para o ScrollTrigger ficar em sincronia. */
export function startSmoothScroll() {
  if (prefersReducedMotion()) return () => {}
  lenis = new Lenis({ lerp: 0.1, anchors: true })
  lenis.on('scroll', ScrollTrigger.update)
  const tick = (time: number) => lenis?.raf(time * 1000)
  gsap.ticker.add(tick)
  // mantém o suavizador de travadas padrão: se a thread travar (ex.: carregando o 3D),
  // as animações de entrada continuam de onde pararam em vez de pular para o fim
  gsap.ticker.lagSmoothing(500, 33)
  return () => {
    gsap.ticker.remove(tick)
    lenis?.destroy()
    lenis = null
  }
}

/** Leva o foco junto com a rolagem, para o próximo Tab continuar a partir do destino. */
function focusTarget(el: HTMLElement | null) {
  if (!el) return
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1
  el.focus({ preventScroll: true })
}

export function scrollToTarget(target: string | HTMLElement | number) {
  if (typeof target === 'number') {
    if (lenis) lenis.scrollTo(target)
    else window.scrollTo({ top: target, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    return
  }
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target
  if (lenis) lenis.scrollTo(target, { offset: -72 })
  else el?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  focusTarget(el)
}

export const lockScroll = (locked: boolean) => (locked ? lenis?.stop() : lenis?.start())
