import { useRef } from 'react'
import { Product3D } from '../components/Product3D'
import { ChargeTitle } from '../components/ChargeTitle'
import { ButtonLink } from '../components/Button'
import { SessionCard } from '../components/SessionCard'
import { motion } from '../lib/motion'
import { isCoarsePointer } from '../lib/device'
import { usePlayback } from '../store/playback'
import { getColor, useConfigurator } from '../store/configurator'
import { gsap, prefersReducedMotion, useGSAP, MOTION_OK } from '../lib/gsap'

const FACTS = ['Até 22 kW na sua garagem', 'Instalação em um dia', 'Garantia de 3 anos']

export function Hero() {
  const root = useRef<HTMLElement>(null)
  const { paused, toggle } = usePlayback()
  const colorName = getColor(useConfigurator((s) => s.color)).name.toLowerCase()

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        gsap.from('[data-hero-fade]', { y: 24, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1, delay: 1.6 })
        gsap.from('[data-hero-stage]', { scale: 0.92, opacity: 0, duration: 1.4, ease: 'expo.out', delay: 0.2 })
        if (isCoarsePointer()) return

        // mouse: o 3D inclina seguindo o cursor (via motion)
        const onMove = (e: PointerEvent) => {
          const nx = (e.clientX / window.innerWidth) * 2 - 1
          const ny = (e.clientY / window.innerHeight) * 2 - 1
          gsap.to(motion.mouse, { x: nx, y: ny, duration: 0.8, ease: 'power2.out', overwrite: true })
        }
        window.addEventListener('pointermove', onMove)
        return () => window.removeEventListener('pointermove', onMove)
      })
    },
    { scope: root },
  )

  return (
    <section ref={root} id="topo" aria-label="Início" className="relative overflow-hidden pt-20">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[90%] bg-[radial-gradient(70%_60%_at_75%_45%,rgb(61_245_160/0.09),transparent_70%)]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-5 pb-10 pt-10 md:min-h-[calc(100svh-8rem)] md:grid-cols-[1.05fr_1fr] md:px-8 md:pt-6">
        <div>
          <ChargeTitle className="font-display text-[clamp(3rem,7.2vw,6rem)] font-bold leading-[0.95] tracking-[-0.035em]">
            Recarregue o futuro, onde você estiver.
          </ChargeTitle>
          <p data-hero-fade className="mt-7 max-w-[34ch] text-lg leading-relaxed text-muted">
            O Voltio Home carrega seu carro durante a noite, na tarifa mais barata, e mostra cada quilowatt no app. Nós projetamos, instalamos e cuidamos de tudo.
          </p>
          <div data-hero-fade className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="#configurar">
              Configurar meu carregador
            </ButtonLink>
            <ButtonLink href="#eficiencia" variant="secondary">
              Por que elétrico?
            </ButtonLink>
          </div>
        </div>
        <div data-hero-stage className="relative z-40 h-[380px] sm:h-[460px] md:h-[600px]">
          <Product3D mode="hero" label={`Carregador Voltio Home em 3D: corpo na cor ${colorName}, com tela, anel de status verde e cabo`} className="absolute inset-0 h-full w-full" />
          <SessionCard className="absolute bottom-2 left-0 hidden sm:block md:-left-4 md:bottom-[12%] xl:-left-[14%]" />
        </div>
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-line px-5 py-4 text-sm text-muted md:px-8">
      <ul className="flex flex-wrap gap-x-10 gap-y-2">
        {FACTS.map((f) => (
          <li key={f} className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-volt" aria-hidden="true"><path d="M14 2 5 14h6l-2 8 10-13h-6z" fill="currentColor" /></svg>
            {f}
          </li>
        ))}
      </ul>
      {!prefersReducedMotion() && (
        <button
          type="button"
          onClick={toggle}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-edge px-4 text-mist transition-colors hover:border-volt"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
            <path d={paused ? 'M7 4v16l13-8z' : 'M6 4h4v16H6zM14 4h4v16h-4z'} />
          </svg>
          {paused ? 'Retomar animações' : 'Pausar animações'}
        </button>
      )}
      </div>
    </section>
  )
}
