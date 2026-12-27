import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP)

export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
/**
 * Modos das seções com história no scroll:
 * - pin: a seção inteira fica fixa e os textos se revezam. Só em telas largas
 *   que comportam o conteúdo todo.
 * - sticky: só o 3D fica fixo (position: sticky) e os textos rolam. É o modo do
 *   celular: nada é cortado, qualquer que seja a altura.
 * - static: movimento reduzido, ou tela baixa demais (zoom alto). Tudo em fluxo,
 *   com o 3D já no estado final.
 */
export type SceneMode = 'pin' | 'sticky' | 'static'
export const PIN_OK = [
  `${MOTION_OK} and (min-width: 1024px) and (min-height: 700px)`,
  `${MOTION_OK} and (min-width: 768px) and (min-height: 880px)`,
].join(', ')
export const STICKY_OK = [
  `${MOTION_OK} and (max-width: 767.98px) and (min-height: 480px)`,
  `${MOTION_OK} and (min-width: 768px) and (min-height: 320px)`,
].join(', ')
/** Para usar com gsap.matchMedia().add: roda sempre; leia o modo com `sceneMode`. */
export const SCENE_CONDITIONS = { pin: PIN_OK, sticky: STICKY_OK, always: '(min-width: 0px)' }
export const sceneMode = (ctx: gsap.Context): SceneMode =>
  ctx.conditions?.pin ? 'pin' : ctx.conditions?.sticky ? 'sticky' : 'static'

/** Gatilho do modo sticky: progresso de 0 a 1 enquanto os textos da história passam. */
export const storyTrigger = (story: Element): ScrollTrigger.Vars => ({
  trigger: story,
  start: 'top 72%',
  end: 'bottom 72%',
  scrub: true,
})

/**
 * No modo sticky os textos têm alturas iguais, mas os passos da animação não.
 * Converte o progresso dos textos no progresso da animação; `stops` são os
 * inícios de cada passo, mais o fim.
 */
export function alignToSteps(p: number, stops: number[]) {
  const x = p * (stops.length - 1)
  const i = Math.min(Math.floor(x), stops.length - 2)
  return stops[i] + (stops[i + 1] - stops[i]) * (x - i)
}
/** O inverso: de um ponto da animação para o progresso dos textos. */
export function stepsToStory(q: number, stops: number[]) {
  const i = Math.max(0, stops.findIndex((s, k) => k > 0 && q <= s) - 1)
  return (i + (q - stops[i]) / (stops[i + 1] - stops[i])) / (stops.length - 1)
}
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export { gsap, ScrollTrigger, SplitText, useGSAP }
