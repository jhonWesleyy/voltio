/**
 * Marca Voltio: o anel de status do carregador (aberto, como um medidor de carga)
 * com um raio no centro. O mesmo anel aparece no produto 3D e no favicon.
 */
export function LogoMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="12.5" fill="none" stroke="currentColor" strokeOpacity=".22" strokeWidth="3" />
      <path d="M16 3.5a12.5 12.5 0 1 1-11.3 7.2" fill="none" stroke="#3df5a0" strokeWidth="3" strokeLinecap="round" />
      <path d="M17.6 8.5 11 17.3h4.6l-1.3 6.2 6.7-8.9h-4.6z" fill="currentColor" />
    </svg>
  )
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-display text-[1.35rem] font-semibold tracking-[-0.04em] ${className}`}>
      <LogoMark />
      voltio
    </span>
  )
}
