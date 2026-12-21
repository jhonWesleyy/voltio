import { useRef, useState } from 'react'
import { useCart, type CartItem } from '../store/cart'
import { buttonClass } from '../lib/buttonClass'
import { gsap, prefersReducedMotion } from '../lib/gsap'

type Props = { item: Omit<CartItem, 'qty'>; className?: string; label?: string }

/**
 * Micro-interação: o botão confirma com um check, uma "faísca" voa até o
 * ícone do carrinho e o contador pulsa.
 */
export function AddToCartButton({ item, className = '', label = 'Adicionar ao carrinho' }: Props) {
  const add = useCart((s) => s.add)
  const btn = useRef<HTMLButtonElement>(null)
  const [done, setDone] = useState(false)

  const onClick = () => {
    add(item)
    setDone(true)
    window.setTimeout(() => setDone(false), 1600)
    if (prefersReducedMotion() || !btn.current) return

    gsap.fromTo(btn.current, { scale: 0.94 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' })

    const target = document.getElementById('cart-button')
    if (!target) return
    const from = btn.current.getBoundingClientRect()
    const to = target.getBoundingClientRect()
    const dot = document.createElement('span')
    dot.setAttribute('aria-hidden', 'true')
    dot.className = 'pointer-events-none fixed z-[70] h-4 w-4 rounded-full bg-volt shadow-[0_0_24px_#3df5a0]'
    dot.style.left = `${from.left + from.width / 2 - 8}px`
    dot.style.top = `${from.top + from.height / 2 - 8}px`
    document.body.appendChild(dot)
    const dx = to.left + to.width / 2 - (from.left + from.width / 2)
    const dy = to.top + to.height / 2 - (from.top + from.height / 2)
    gsap
      .timeline({ onComplete: () => dot.remove() })
      .to(dot, { x: dx, duration: 0.75, ease: 'power1.inOut' }, 0)
      .to(dot, { y: dy, duration: 0.75, ease: 'back.in(1.6)' }, 0)
      .to(dot, { scale: 0.3, opacity: 0, duration: 0.2 }, 0.6)
      .fromTo('#cart-badge', { scale: 1.6 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }, 0.72)
      .fromTo(target, { rotate: -12 }, { rotate: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' }, 0.72)
  }

  return (
    <button
      ref={btn}
      type="button"
      onClick={onClick}
      className={buttonClass('primary', 'md', `relative inline-flex items-center justify-center gap-2 overflow-hidden ${className}`)}
    >
      <span className={`flex items-center gap-2 transition-transform duration-300 ${done ? '-translate-y-10' : ''}`}>
        {label}
      </span>
      <span
        className={`absolute inset-0 flex items-center justify-center gap-2 transition-transform duration-300 ${done ? '' : 'translate-y-10'}`}
        aria-hidden={!done}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="m5 12 5 5 9-10" />
        </svg>
        Adicionado
      </span>
      <span className="sr-only" role="status">
        {done ? `${item.name} adicionado ao carrinho` : ''}
      </span>
    </button>
  )
}
