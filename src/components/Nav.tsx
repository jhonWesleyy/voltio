import { useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { ButtonLink } from './Button'
import { IconButton } from './IconButton'
import { Logo } from './Logo'
import { cartCount, useCart } from '../store/cart'
import { scrollToTarget } from '../lib/smoothScroll'
import { gsap, useGSAP, MOTION_OK } from '../lib/gsap'

const LINKS = [
  ['#eficiencia', 'Eficiência'],
  ['#veiculos', 'Veículos'],
  ['#frotas', 'Frotas'],
  ['#por-dentro', 'Por dentro'],
  ['#configurar', 'Configurar'],
  ['#specs', 'Especificações'],
  ['#economia', 'Economia'],
  ['#solucoes', 'Soluções'],
] as const

export function Nav() {
  const count = useCart((s) => cartCount(s.items))
  const setOpen = useCart((s) => s.setOpen)
  const bar = useRef<HTMLElement>(null)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const [menu, setMenu] = useState(false)

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !menu) return
    setMenu(false)
    menuBtn.current?.focus()
  }
  const onBlur = (e: FocusEvent<HTMLElement>) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setMenu(false)
  }

  useGSAP(() => {
    gsap.matchMedia().add(MOTION_OK, () => {
      gsap.from(bar.current, { yPercent: -100, opacity: 0, duration: 0.8, ease: 'power3.out', delay: 0.1 })
    })
  })

  return (
    <header ref={bar} onKeyDown={onKeyDown} onBlur={onBlur} className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-5">
      <nav className="glass mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 rounded-full !bg-ink/60 pl-5 pr-2 md:pl-6" aria-label="Principal">
        <a href="#topo" onClick={(e) => (e.preventDefault(), scrollToTarget('#topo'))} aria-label="Voltio, início" className="flex items-center pointer-coarse:min-h-11">
          <Logo />
        </a>
        <ul className="hidden items-center gap-6 text-sm text-muted xl:flex">
          {LINKS.map(([href, label]) => (
            <li key={href}>
              <a
                href={href}
                onClick={(e) => (e.preventDefault(), scrollToTarget(href))}
                className="transition-colors hover:text-mist"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          <IconButton
            id="cart-button"
            label={`Abrir carrinho, ${count} ${count === 1 ? 'item' : 'itens'}`}
            path="M5 7h14l-1.4 10.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8zM9 7a3 3 0 0 1 6 0"
            onClick={() => setOpen(true)}
          >
            <span
              id="cart-badge"
              className={`absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-volt px-1 text-[11px] font-bold text-ink transition-transform ${count ? 'scale-100' : 'invisible scale-0'}`}
            >
              {count}
            </span>
          </IconButton>
          <ButtonLink href="#configurar" size="sm" className="max-sm:hidden">
            Configurar o meu
          </ButtonLink>
          <IconButton
            ref={menuBtn}
            label="Menu"
            path={menu ? 'M6 6l12 12M18 6 6 18' : 'M5 8h14M5 16h14'}
            onClick={() => setMenu((m) => !m)}
            aria-expanded={menu}
            aria-controls="menu-secoes"
            className="xl:hidden"
          />
        </div>
        <ul
          id="menu-secoes"
          hidden={!menu}
          data-lenis-prevent
          className="absolute inset-x-0 top-16 max-h-[calc(100svh-5.5rem)] overflow-y-auto rounded-panel-sm border border-line bg-deep p-3 shadow-2xl xl:hidden"
        >
          {LINKS.map(([href, label]) => (
            <li key={href}>
              <a
                href={href}
                onClick={(e) => {
                  e.preventDefault()
                  setMenu(false)
                  scrollToTarget(href)
                }}
                className="flex min-h-11 items-center rounded-xl px-4 font-display text-lg text-mist transition-colors hover:bg-surface"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
