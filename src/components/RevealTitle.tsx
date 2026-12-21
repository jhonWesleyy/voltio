import { useRef, type ElementType, type ReactNode } from 'react'
import { gsap, SplitText, useGSAP, MOTION_OK } from '../lib/gsap'

type Props = { as?: ElementType; children: ReactNode; className?: string; id?: string; immediate?: boolean }

/** Título revelado linha a linha com SplitText (máscara por linha). */
export function RevealTitle({ as: Tag = 'h2', children, className, id, immediate }: Props) {
  const el = useRef<HTMLElement>(null)
  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => {
        let split: SplitText | undefined
        // espera as fontes para o SplitText medir as linhas certas
        document.fonts.ready.then(() => {
          if (!el.current) return
          split = SplitText.create(el.current, {
            type: 'lines,words',
            mask: 'lines',
            linesClass: 'split-line',
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.words, {
                yPercent: 110,
                duration: 0.9,
                ease: 'power4.out',
                stagger: 0.05,
                delay: immediate ? 0.15 : 0,
                scrollTrigger: immediate ? undefined : { trigger: el.current, start: 'top 85%', once: true },
              }),
          })
        })
        return () => split?.revert()
      })
    },
    { scope: el },
  )
  return (
    <Tag ref={el} id={id} className={className}>
      {children}
    </Tag>
  )
}
