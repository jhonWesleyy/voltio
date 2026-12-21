/** Imagem estática usada enquanto o 3D carrega ou se o WebGL falhar. */
export function ChargerIllustration({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 320" className={className} role="img" aria-label="Carregador Voltio Home">
      <defs>
        <linearGradient id="shell" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#3a423e" />
          <stop offset="1" stopColor="#1c2220" />
        </linearGradient>
      </defs>
      <rect x="62" y="30" width="116" height="190" rx="22" fill="url(#shell)" />
      <rect x="74" y="42" width="92" height="160" rx="6" fill="#060b09" />
      <rect x="92" y="62" width="56" height="28" rx="3" fill="#0d2a1f" />
      <rect x="98" y="70" width="8" height="12" fill="#3df5a0" />
      <rect x="110" y="70" width="8" height="12" fill="#3df5a0" opacity=".6" />
      <rect x="122" y="70" width="8" height="12" fill="#3df5a0" opacity=".35" />
      <circle cx="120" cy="140" r="22" fill="none" stroke="#3df5a0" strokeWidth="4" />
      <path d="M123 126 112 142h7l-3 12 11-16h-7z" fill="#3df5a0" />
      <path d="M120 220c0 40 10 60 40 60s34-30 30-80" fill="none" stroke="#121614" strokeWidth="8" strokeLinecap="round" />
      <rect x="180" y="170" width="20" height="40" rx="8" fill="#1b201e" />
    </svg>
  )
}
