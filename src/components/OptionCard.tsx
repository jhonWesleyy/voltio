import type { ComponentProps } from 'react'

type Props = { align?: 'start' | 'center' } & Omit<ComponentProps<'input'>, 'type'>

/** Escolha única com rádio nativo (as setas do teclado funcionam). Use `center` para rótulos curtos. */
export function OptionCard({ align = 'start', children, className = '', ...input }: Props) {
  return (
    <label className={`relative cursor-pointer ${className}`}>
      <input type="radio" className="peer sr-only" {...input} />
      <span
        className={`block h-full rounded-xl border border-edge py-3 transition-colors hover:border-muted peer-checked:border-volt peer-checked:bg-volt/10 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-volt ${
          align === 'center' ? 'px-2 text-center text-sm font-semibold' : 'px-4'
        }`}
      >
        {children}
      </span>
    </label>
  )
}
