import type { ComponentProps } from 'react'

/** Alterna entre poucas opções de visualização. Agrupe com role="group" e aria-label. */
export function Chip({ pressed, className = '', ...rest }: { pressed: boolean } & Omit<ComponentProps<'button'>, 'type'>) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={`rounded-full border px-4 py-1.5 text-sm transition-colors pointer-coarse:min-h-11 ${
        pressed ? 'border-volt bg-volt text-ink' : 'border-edge text-mist hover:border-mist'
      } ${className}`}
      {...rest}
    />
  )
}
