export type ButtonVariant = 'primary' | 'secondary'
export type ButtonSize = 'md' | 'sm'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-volt text-ink hover:bg-volt-hover disabled:hover:bg-volt',
  secondary: 'border border-edge text-mist hover:border-volt',
}
const SIZE: Record<ButtonSize, string> = {
  md: 'px-6 py-3.5',
  sm: 'px-4 py-2 text-sm pointer-coarse:min-h-11',
}

/** Classes do botão em pílula. Fora do `Button` para o AddToCartButton usar o mesmo visual. */
export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className = '') =>
  `inline-flex items-center justify-center rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${VARIANT[variant]} ${SIZE[size]} ${className}`
