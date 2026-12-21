import type { ComponentProps, ReactNode } from 'react'
import { buttonClass, type ButtonSize, type ButtonVariant } from '../lib/buttonClass'
import { scrollToTarget } from '../lib/smoothScroll'

type Look = { variant?: ButtonVariant; size?: ButtonSize; className?: string; children: ReactNode }

export function Button({ variant, size, className, type = 'button', ...rest }: Look & ComponentProps<'button'>) {
  return <button type={type} className={buttonClass(variant, size, className)} {...rest} />
}

/** Mesmo visual do Button, para levar a uma seção da página com scroll suave. */
export function ButtonLink({ variant, size, className, href, children }: Look & { href: `#${string}` }) {
  return (
    <a href={href} onClick={(e) => (e.preventDefault(), scrollToTarget(href))} className={buttonClass(variant, size, className)}>
      {children}
    </a>
  )
}
