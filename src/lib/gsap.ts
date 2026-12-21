import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
/**
 * Seções fixas (pin) só quando a tela comporta o conteúdo inteiro. Em telas
 * baixas ou com zoom, a seção volta ao fluxo normal para nada ser cortado.
 */
export const PIN_OK = [
  `${MOTION_OK} and (min-width: 1024px) and (min-height: 700px)`,
  `${MOTION_OK} and (min-width: 768px) and (min-height: 880px)`,
  `${MOTION_OK} and (min-width: 360px) and (max-width: 767.98px) and (min-height: 880px)`,
].join(', ')
/** Para usar com gsap.matchMedia().add: roda sempre e informa em `conditions.pin` se há pin. */
export const PIN_CONDITIONS = { pin: PIN_OK, always: '(min-width: 0px)' }
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export { gsap, ScrollTrigger, SplitText, useGSAP }
