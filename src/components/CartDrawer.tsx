import { useEffect, useRef } from 'react'
import { cartTotal, useCart } from '../store/cart'
import { brl } from '../lib/format'
import { Button } from './Button'
import { IconButton } from './IconButton'
import { gsap, useGSAP, prefersReducedMotion } from '../lib/gsap'
import { lockScroll } from '../lib/smoothScroll'

export function CartDrawer() {
  const { items, open, requested, setOpen, setQty, remove, requestVisit } = useCart()
  const done = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const wasOpen = useRef(false)

  // painel começa fora da tela (via GSAP, para não brigar com classes de translate)
  useGSAP(() => void gsap.set(panel.current, { xPercent: 100 }), { scope: root })

  // abre e fecha com GSAP; o elemento fica "inert" quando fechado
  useGSAP(
    () => {
      const d = prefersReducedMotion() ? 0 : 1
      // reabrir durante o fechamento não pode deixar o onComplete antigo esconder o painel
      gsap.killTweensOf(panel.current)
      if (open) {
        gsap.set(root.current, { visibility: 'visible' })
        gsap.to('[data-overlay]', { opacity: 1, duration: 0.3 * d })
        gsap.fromTo(panel.current, { xPercent: 100 }, { xPercent: 0, duration: 0.55 * d, ease: 'expo.out' })
        gsap.from('[data-cart-item]', { x: 40, opacity: 0, stagger: 0.05, duration: 0.4 * d, delay: 0.15 * d })
      } else {
        gsap.to('[data-overlay]', { opacity: 0, duration: 0.25 * d })
        gsap.to(panel.current, {
          xPercent: 100,
          duration: 0.4 * d,
          ease: 'power3.in',
          onComplete: () => void gsap.set(root.current, { visibility: 'hidden' }),
        })
      }
    },
    { dependencies: [open], scope: root, revertOnUpdate: false },
  )

  useEffect(() => {
    lockScroll(open)
    if (open) {
      closeBtn.current?.focus()
    } else if (wasOpen.current) document.getElementById('cart-button')?.focus()
    wasOpen.current = open
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  // a lista e o botão somem ao pedir a visita; o foco vai para a confirmação, que é lida em seguida
  useEffect(() => {
    if (requested) done.current?.focus()
  }, [requested])

  const total = cartTotal(items)
  // o botão clicado some junto com o item; o foco vai para o título em vez de se perder
  const removeItem = (id: string) => {
    title.current?.focus()
    remove(id)
  }

  return (
    <div ref={root} className="invisible fixed inset-0 z-[60]" inert={!open}>
      <div data-overlay className="absolute inset-0 bg-black/60 opacity-0 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/5 bg-deep/95 backdrop-blur-xl"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <h2 ref={title} id="cart-title" tabIndex={-1} className="font-display text-xl font-semibold">
            Seu carrinho
          </h2>
          <IconButton ref={closeBtn} label="Fechar carrinho" path="M6 6l12 12M18 6 6 18" onClick={() => setOpen(false)} />
        </div>

        {requested ? (
          <div ref={done} tabIndex={-1} className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-muted outline-none">
            <p className="font-display text-2xl font-semibold text-mist">Visita solicitada.</p>
            <p className="text-sm">Um técnico entra em contato em até um dia útil para combinar a data e avaliar a instalação.</p>
            <Button variant="secondary" className="mt-3" onClick={() => setOpen(false)}>
              Voltar para a página
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-muted">
            <p className="font-display text-lg text-mist">Nada por aqui ainda.</p>
            <p className="text-sm">Monte seu carregador no configurador e ele aparece aqui.</p>
          </div>
        ) : (
          <ul className="flex-1 space-y-3 overflow-y-auto px-6 py-5" data-lenis-prevent>
            {items.map((i) => (
              <li key={i.id} data-cart-item className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{i.name}</p>
                    <p className="text-sm text-muted">{i.variant}</p>
                  </div>
                  <button type="button" onClick={() => removeItem(i.id)} aria-label={`Remover ${i.name}, ${i.variant}`} className="text-xs text-muted underline-offset-2 hover:text-mist hover:underline pointer-coarse:-my-3 pointer-coarse:-mr-2 pointer-coarse:min-h-11 pointer-coarse:px-2">
                    Remover
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center rounded-full border border-edge" role="group" aria-label={`Quantidade de ${i.name}`}>
                    <button type="button" className="h-8 w-8 pointer-coarse:h-11 pointer-coarse:w-11" onClick={() => (i.qty > 1 ? setQty(i.id, i.qty - 1) : removeItem(i.id))} aria-label="Diminuir">
                      −
                    </button>
                    <span className="w-6 text-center tabular-nums" aria-live="polite">
                      {i.qty}
                    </span>
                    <button type="button" className="h-8 w-8 pointer-coarse:h-11 pointer-coarse:w-11" onClick={() => setQty(i.id, i.qty + 1)} aria-label="Aumentar">
                      +
                    </button>
                  </div>
                  <p className="font-display font-semibold tabular-nums">{brl(i.price * i.qty)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="border-t border-line px-6 py-5">
          {!requested && (
            <>
              <div className="mb-4 flex items-center justify-between">
                <span className="text-muted">Total</span>
                <span className="font-display text-2xl font-semibold tabular-nums">{brl(total)}</span>
              </div>
              <Button disabled={!items.length} onClick={requestVisit} className="w-full">
                Agendar visita técnica
              </Button>
            </>
          )}
          <p className="mt-3 text-center text-xs text-muted">Projeto demonstrativo: nenhum pedido é enviado.</p>
        </div>
      </div>
    </div>
  )
}
