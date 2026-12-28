import { useEffect, useState, type RefObject } from 'react'

/** Uma tela de antecedência: dá tempo de montar a cena antes de ela aparecer. */
const MARGIN = '100% 0px'
/** Tempo perto da tela antes de montar. Quem só passa num salto de âncora não monta. */
const DWELL = 150
/** Folga para o React e o primeiro desenho terminarem antes da próxima cena. */
const SETTLE_FRAMES = 12

const nextFrame = () => new Promise((r) => requestAnimationFrame(r))

/** Cenas perto da tela que ainda não foram montadas. */
const waiting = new Map<Element, () => void>()
let busy = false

/** Distância até a tela; zero quando já aparece. */
function distance(el: Element) {
  const { top, bottom } = el.getBoundingClientRect()
  return Math.max(0, top - window.innerHeight, -bottom)
}

/** Monta uma cena por vez, da mais próxima para a mais distante, com quadros livres entre elas. */
async function drain() {
  if (busy) return
  busy = true
  await nextFrame()
  while (waiting.size) {
    const [el, mount] = [...waiting].reduce((a, b) => (distance(b[0]) < distance(a[0]) ? b : a))
    waiting.delete(el)
    mount()
    for (let i = 0; i < SETTLE_FRAMES; i++) await nextFrame()
  }
  busy = false
}

/**
 * Devolve o código das cenas 3D quando é hora de montar esta: na primeira vez que
 * o elemento se aproxima da tela. Até lá, ou se o download falhar, devolve null.
 * Depois a cena continua montada, para não refazer o trabalho a cada ida e volta.
 * Sem WebGL, passe `enabled` falso: nada é baixado.
 */
export function useNearScene<T extends object>(ref: RefObject<HTMLElement | null>, load: () => Promise<T>, enabled: boolean) {
  const [scenes, setScenes] = useState<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!enabled || !el || scenes) return
    let near = false
    let timer = 0

    const enqueue = async () => {
      const loaded = await load().catch(() => null)
      if (!loaded || !near) return
      waiting.set(el, () => setScenes(loaded))
      void drain()
    }

    const io = new IntersectionObserver(
      (entries) => {
        near = entries[entries.length - 1].isIntersecting
        clearTimeout(timer)
        if (near) timer = window.setTimeout(enqueue, DWELL)
        else waiting.delete(el)
      },
      { rootMargin: MARGIN },
    )
    io.observe(el)
    return () => {
      near = false
      clearTimeout(timer)
      waiting.delete(el)
      io.disconnect()
    }
  }, [ref, load, enabled, scenes])

  return scenes
}
