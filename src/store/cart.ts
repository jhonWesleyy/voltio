import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type CartItem = {
  id: string
  name: string
  variant: string
  price: number
  qty: number
}

/** O localStorage pode ter sido editado ou gravado por outra versão: só entra item com o formato certo. */
const isCartItem = (v: unknown): v is CartItem => {
  if (typeof v !== 'object' || v === null) return false
  const i = v as Record<string, unknown>
  return (
    typeof i.id === 'string' &&
    typeof i.name === 'string' &&
    typeof i.variant === 'string' &&
    Number.isFinite(i.price) &&
    (i.price as number) >= 0 &&
    Number.isSafeInteger(i.qty) &&
    (i.qty as number) > 0
  )
}

const savedItems = (saved: unknown): CartItem[] => {
  const items = (saved as { items?: unknown } | null | undefined)?.items
  return Array.isArray(items) ? items.filter(isCartItem) : []
}

type CartState = {
  items: CartItem[]
  open: boolean
  /** visita técnica pedida nesta abertura do carrinho */
  requested: boolean
  add: (item: Omit<CartItem, 'qty'>) => void
  setQty: (id: string, qty: number) => void
  remove: (id: string) => void
  setOpen: (open: boolean) => void
  requestVisit: () => void
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      open: false,
      requested: false,
      add: (item) =>
        set((s) => {
          const found = s.items.find((i) => i.id === item.id)
          return {
            items: found
              ? s.items.map((i) => (i.id === item.id ? { ...i, qty: i.qty + 1 } : i))
              : [...s.items, { ...item, qty: 1 }],
          }
        }),
      setQty: (id, qty) =>
        set((s) => ({
          items: qty <= 0 ? s.items.filter((i) => i.id !== id) : s.items.map((i) => (i.id === id ? { ...i, qty } : i)),
        })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      // a confirmação fica na tela enquanto o painel fecha e some na próxima abertura
      setOpen: (open) => set(open ? { open, requested: false } : { open }),
      requestVisit: () => set({ items: [], requested: true }),
    }),
    {
      name: 'voltio-cart',
      partialize: (s) => ({ items: s.items }),
      merge: (saved, current) => ({ ...current, items: savedItems(saved) }),
    },
  ),
)

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.qty, 0)
export const cartTotal = (items: CartItem[]) => items.reduce((n, i) => n + i.qty * i.price, 0)
