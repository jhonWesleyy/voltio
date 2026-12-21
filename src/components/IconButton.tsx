import type { ComponentProps } from 'react'

type Props = { label: string; path: string } & Omit<ComponentProps<'button'>, 'type' | 'aria-label'>

/** Botão redondo só com ícone. `path` é o traço num quadro de 24 por 24; `label` é o nome acessível. */
export function IconButton({ label, path, className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`relative grid h-10 w-10 place-items-center rounded-full border border-edge text-mist transition-colors hover:border-volt pointer-coarse:h-11 pointer-coarse:w-11 ${className}`}
      {...rest}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d={path} />
      </svg>
      {children}
    </button>
  )
}
