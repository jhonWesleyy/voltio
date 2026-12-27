import { useRef } from 'react'
import { Product3D } from '../components/Product3D'
import { RevealTitle } from '../components/RevealTitle'
import { motion } from '../lib/motion'
import { gsap, ScrollTrigger, sceneMode, storyTrigger, useGSAP, SCENE_CONDITIONS } from '../lib/gsap'

export const PARTS = [
  { name: 'Placa de fixação', desc: 'Aço galvanizado. Parede ou pedestal, com gabarito de furação.' },
  { name: 'Módulo de potência', desc: 'Até 22 kW em corrente alternada, com dissipação passiva e sem ventoinha.' },
  { name: 'Carcaça', desc: 'Policarbonato com proteção IP65 contra chuva e poeira. Cor e acabamento à sua escolha.' },
  { name: 'Painel frontal', desc: 'Vidro temperado com leitor RFID para liberar a recarga só para quem você quiser.' },
  { name: 'Display e anel de status', desc: 'Mostra potência, tempo restante e kWh. O anel pulsa enquanto carrega.' },
  { name: 'Cabo e conector Tipo 2', desc: 'Cabo de 5 m e conector padrão para recarga AC no Brasil.' },
]

export function Exploded() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      const items = gsap.utils.toArray<HTMLElement>('[data-part]')
      const setActive = (idx: number) => {
        if (motion.activePart === idx) return
        motion.activePart = idx
        items.forEach((el, i) => el.toggleAttribute('data-active', i === idx))
      }

      mm.add(SCENE_CONDITIONS, (ctx) => {
        const mode = sceneMode(ctx)
        // sem animação: vista já explodida, com todas as descrições à mostra
        if (mode === 'static') {
          motion.explode = 1
          return () => {
            motion.explode = 0
          }
        }
        if (mode === 'sticky') {
          root.current?.classList.add('is-sticky')
          const story = root.current!.querySelector('.story')!
          // as peças se separam enquanto o título passa; depois a lista percorre uma a uma
          ScrollTrigger.create({
            trigger: root.current,
            start: 'top 40%',
            endTrigger: story,
            end: 'top 72%',
            scrub: true,
            onUpdate: (self) => {
              motion.explode = self.progress
            },
          })
          ScrollTrigger.create({
            ...storyTrigger(story),
            onUpdate: (self) => setActive(Math.min(PARTS.length - 1, Math.floor(self.progress * PARTS.length))),
            onLeaveBack: () => setActive(-1),
          })
          return () => {
            root.current?.classList.remove('is-sticky')
            motion.explode = 0
            setActive(-1)
          }
        }
        root.current?.classList.add('is-pinned')
        gsap.timeline({
          scrollTrigger: {
            trigger: root.current,
            pin: '[data-pin]',
            start: 'top top',
            end: () => `+=${window.innerHeight * 2.5}`,
            scrub: 0.6,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              // primeiro terço separa as peças, depois percorre os rótulos
              motion.explode = gsap.utils.clamp(0, 1, self.progress / 0.3)
              const p = (self.progress - 0.25) / 0.75
              setActive(p < 0 ? -1 : Math.min(PARTS.length - 1, Math.floor(p * PARTS.length)))
            },
            onLeaveBack: () => setActive(-1),
          },
        })
        return () => {
          root.current?.classList.remove('is-pinned')
          motion.explode = 0
          setActive(-1)
        }
      })
    },
    { scope: root },
  )

  return (
    <section ref={root} id="por-dentro" className="relative bg-ink" aria-labelledby="exploded-title">
      <div data-pin className="story-grid mx-auto grid min-h-svh max-w-7xl items-center gap-2 px-5 pb-6 pt-16 md:gap-6 md:pb-10 md:pt-20 md:grid-cols-[1.2fr_1fr] md:px-8">
        <div className="stage relative h-[36svh] [--stage:var(--color-ink)] md:h-[78svh]">
          <Product3D mode="explode" label="Vista explodida do Voltio Home em 3D, com as seis peças separadas" className="absolute inset-0 h-full w-full" />
        </div>
        <div>
          <p className="mb-2 text-sm text-muted md:mb-3">Voltio Home, peça por peça</p>
          <RevealTitle id="exploded-title" className="font-display text-2xl font-bold leading-tight md:text-5xl">
            Seis peças. Nenhuma sobrando.
          </RevealTitle>
          <ol className="story mt-3 md:mt-8 md:space-y-1">
            {PARTS.map((p, i) => (
              <li
                key={p.name}
                data-part
                className="group rounded-xl border border-transparent px-3 py-1.5 transition-colors md:px-4 data-[active]:border-line data-[active]:bg-surface md:py-3"
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-sm text-muted tabular-nums group-data-[active]:text-volt">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    <p className="part-desc text-sm text-muted">
                      {p.desc}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
