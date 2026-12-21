import { useRef, type ReactNode } from 'react'
import { gsap, useGSAP, MOTION_OK } from '../lib/gsap'

/**
 * Título que "carrega": começa só com o contorno e se preenche da esquerda
 * para a direita, como uma bateria. A camada preenchida é decorativa
 * (aria-hidden); leitores de tela leem só o texto de base.
 */
export function ChargeTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLHeadingElement>(null)

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        const state = { p: 0 }
        const fill = root.current!.querySelector<HTMLElement>('[data-fill]')!
        const front = root.current!.querySelector<HTMLElement>('[data-front]')!
        const render = () => {
          fill.style.clipPath = `inset(0 ${100 - state.p}% 0 0)`
          front.style.transform = `translateX(${state.p}cqw)`
        }
        render()
        gsap
          .timeline({ delay: 0.35 })
          .to(state, { p: 100, duration: 2.2, ease: 'power2.inOut', onUpdate: render })
          .to(front, { opacity: 0, duration: 0.4 }, '-=0.15')
      })
    },
    { scope: root },
  )

  return (
    <h1 ref={root} className={`relative [container-type:inline-size] ${className}`}>
      <span className="charge-outline block">{children}</span>
      <span data-fill aria-hidden="true" className="titanium-fill absolute inset-0 block">
        {children}
      </span>
      <span
        data-front
        aria-hidden="true"
        className="pointer-events-none absolute -left-[3px] -top-[2%] h-[104%] w-[3px] rounded-full bg-volt opacity-0 shadow-[0_0_18px_#3df5a0] motion-safe:opacity-100"
      />
    </h1>
  )
}
