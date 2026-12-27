import { useRef } from 'react'
import { Product3D } from '../components/Product3D'
import { motion } from '../lib/motion'
import { gsap, ScrollTrigger, sceneMode, storyTrigger, useGSAP, SCENE_CONDITIONS } from '../lib/gsap'

const STEPS = [
  {
    kicker: 'Combustão',
    title: 'Um motor a gasolina desperdiça a maior parte da energia em calor.',
    body: 'Só cerca de um quarto a um terço da energia do combustível vira movimento. O resto aquece o motor, o escapamento e o ar.',
    gauge: 30,
  },
  {
    kicker: 'Elétrico',
    title: 'O motor elétrico aproveita quase tudo o que recebe.',
    body: 'Em geral, mais de 80% da energia que sai da bateria chega às rodas. É o maior argumento a favor dos veículos elétricos.',
    gauge: 85,
  },
  {
    kicker: 'Na prática',
    title: 'O mesmo trajeto, com bem menos energia.',
    body: 'Como quase nada se perde no caminho, cada quilômetro rodado consome uma fração da energia de um carro a combustão.',
    gauge: 85,
  },
  {
    kicker: 'No bolso',
    title: 'Custo por quilômetro bem menor.',
    body: 'A diferença cresce quando a recarga é feita em casa ou em estações com tarifa controlada, como as da rede Voltio.',
    gauge: 85,
  },
  {
    kicker: 'Frotas',
    title: 'Para empresas, o ganho se multiplica.',
    body: 'Cada veículo economiza, e os relatórios de consumo da Voltio deixam os gastos da frota sob controle, carro a carro.',
    gauge: 85,
  },
]

export function Efficiency() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(SCENE_CONDITIONS, (ctx) => {
        const mode = sceneMode(ctx)
        if (mode === 'static') return
        if (mode === 'sticky') {
          root.current?.classList.add('is-sticky')
          ScrollTrigger.create({
            ...storyTrigger(root.current!.querySelector('.story')!),
            onUpdate: (self) => {
              motion.spin = self.progress
            },
          })
          return () => {
            root.current?.classList.remove('is-sticky')
            motion.spin = 0
          }
        }
        root.current?.classList.add('is-pinned')
        const steps = gsap.utils.toArray<HTMLElement>('[data-step]')
        const dots = gsap.utils.toArray<HTMLElement>('[data-dot]')
        const gauge = { v: 0 }
        const gaugeText = root.current!.querySelector<HTMLElement>('[data-gauge-value]')!
        const renderGauge = () => {
          gsap.set('[data-gauge-fill]', { scaleX: gauge.v / 100 })
          gaugeText.textContent = `${Math.round(gauge.v)}%`
        }

        // só opacidade: os textos inativos continuam acessíveis a leitores de tela
        gsap.set(steps.slice(1), { opacity: 0, y: 30 })
        gauge.v = STEPS[0].gauge
        renderGauge()

        const tl = gsap.timeline({
          defaults: { ease: 'power2.inOut' },
          scrollTrigger: {
            trigger: root.current,
            pin: true,
            start: 'top top',
            end: () => `+=${window.innerHeight * STEPS.length}`,
            scrub: 0.8,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              motion.spin = self.progress
              const active = Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length))
              dots.forEach((d, i) => d.classList.toggle('bg-volt', i <= active))
            },
          },
        })
        steps.forEach((step, i) => {
          if (i === 0) {
            tl.to({}, { duration: 0.6 })
            return
          }
          tl.to(steps[i - 1], { opacity: 0, y: -30, duration: 0.4 })
            .to(step, { opacity: 1, y: 0, duration: 0.5 }, '<0.25')
            .to(gauge, { v: STEPS[i].gauge, duration: 0.6, onUpdate: renderGauge }, '<')
            .to('[data-gauge-fill]', { backgroundColor: STEPS[i].gauge > 50 ? '#3df5a0' : '#ff8a4c', duration: 0.3 }, '<')
            .to({}, { duration: 0.6 })
        })
        return () => {
          root.current?.classList.remove('is-pinned')
          motion.spin = 0
        }
      })
    },
    { scope: root },
  )

  return (
    <section ref={root} id="eficiencia" className="group relative bg-deep" aria-labelledby="eficiencia-title">
      <h2 id="eficiencia-title" className="sr-only">Eficiência dos veículos elétricos</h2>
      <div className="story-grid mx-auto grid max-w-7xl gap-8 px-5 py-20 md:px-8 group-[.is-pinned]:h-svh group-[.is-pinned]:grid-rows-[42%_1fr] group-[.is-pinned]:py-0 group-[.is-pinned]:pt-16 md:grid-cols-2 md:group-[.is-pinned]:grid-rows-1">
        <div className="stage relative order-1 h-[360px] [--stage:var(--color-deep)] group-[.is-pinned]:h-auto md:order-2 md:h-[520px]">
          <Product3D mode="spin" label="Carregador Voltio Home em 3D, girando conforme a rolagem" className="absolute inset-0 h-full w-full" />
        </div>

        <div className="order-2 flex flex-col justify-center md:order-1">
          <div className="mb-4 hidden items-center md:mb-8 gap-4 group-[.is-pinned]:flex">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
              <div data-gauge-fill className="h-full origin-left scale-x-0 rounded-full bg-heat" />
            </div>
            <span data-gauge-value className="w-14 font-display text-2xl font-bold tabular-nums" />
          </div>
          <p className="mb-2 hidden text-sm text-muted group-[.is-pinned]:block">
            Energia que vira movimento
          </p>

          <div className="story space-y-12 group-[.is-pinned]:relative group-[.is-pinned]:mt-4 group-[.is-pinned]:min-h-[260px] md:group-[.is-pinned]:min-h-[340px] group-[.is-pinned]:space-y-0">
            {STEPS.map((s) => (
              <article key={s.kicker} data-step className="group-[.is-pinned]:absolute group-[.is-pinned]:inset-x-0 group-[.is-pinned]:top-0">
                <p className="mb-3 text-sm font-semibold text-volt">{s.kicker}</p>
                <h3 className="font-display text-3xl font-bold leading-tight group-[.is-pinned]:text-2xl md:text-5xl md:group-[.is-pinned]:text-5xl">{s.title}</h3>
                <p className="mt-4 max-w-lg text-muted md:text-lg">{s.body}</p>
              </article>
            ))}
          </div>

          <div className="mt-10 hidden gap-2 group-[.is-pinned]:flex" aria-hidden="true">
            {STEPS.map((s) => (
              <span key={s.kicker} data-dot className="h-1 w-8 rounded-full bg-line transition-colors" />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
