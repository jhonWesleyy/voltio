import { useRef } from 'react'
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap'

type Props = { to: number; decimals?: number; prefix?: string; suffix?: string; className?: string }

/** Número que conta até o valor final quando entra na tela. */
export function Counter({ to, decimals = 0, prefix = '', suffix = '', className }: Props) {
  const el = useRef<HTMLSpanElement>(null)
  const fmt = (v: number) =>
    prefix + v.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix

  useGSAP(() => {
    if (!el.current || prefersReducedMotion()) return
    const obj = { v: 0 }
    el.current.textContent = fmt(0)
    gsap.to(obj, {
      v: to,
      duration: 1.6,
      ease: 'power3.out',
      scrollTrigger: { trigger: el.current, start: 'top bottom', once: true },
      onUpdate: () => {
        if (el.current) el.current.textContent = fmt(obj.v)
      },
    })
  }, [to])

  return (
    <span ref={el} className={`tabular-nums ${className ?? ''}`}>
      {fmt(to)}
    </span>
  )
}
