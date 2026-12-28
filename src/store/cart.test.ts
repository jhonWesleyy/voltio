// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { cartCount, cartTotal, useCart } from './cart'

const KEY = 'voltio-cart'
const item = { id: 'home-11-volt-fosco', name: 'Voltio Home', variant: '11 kW, Verde volt, Fosco', price: 4290 }
const other = { ...item, id: 'home-7-gelo-fosco', price: 3490 }
const cart = () => useCart.getState()

beforeEach(() => {
  useCart.setState(useCart.getInitialState(), true)
  localStorage.clear()
})

describe('itens do carrinho', () => {
  it('soma a quantidade ao adicionar a mesma configuração', () => {
    cart().add(item)
    cart().add(item)
    expect(cart().items).toEqual([{ ...item, qty: 2 }])
  })

  it('separa configurações diferentes e calcula contagem e total', () => {
    cart().add(item)
    cart().add(other)
    cart().setQty(other.id, 3)
    expect(cart().items).toHaveLength(2)
    expect(cartCount(cart().items)).toBe(4)
    expect(cartTotal(cart().items)).toBe(4290 + 3 * 3490)
  })

  it('remove o item pedido, ou aquele cuja quantidade chega a zero', () => {
    cart().add(item)
    cart().add(other)
    cart().remove(item.id)
    expect(cart().items.map((i) => i.id)).toEqual([other.id])
    cart().setQty(other.id, 0)
    expect(cart().items).toEqual([])
  })
})

describe('visita técnica', () => {
  it('esvazia o carrinho e mantém a confirmação até a próxima abertura', () => {
    cart().add(item)
    cart().setOpen(true)
    cart().requestVisit()
    expect(cart()).toMatchObject({ items: [], requested: true })
    cart().setOpen(false)
    expect(cart().requested).toBe(true)
    cart().setOpen(true)
    expect(cart().requested).toBe(false)
  })
})

describe('carrinho salvo no navegador', () => {
  const restore = async (raw: string) => {
    localStorage.setItem(KEY, raw)
    await useCart.persist.rehydrate()
    return cart().items
  }
  const saved = (items: unknown) => JSON.stringify({ state: { items }, version: 0 })

  it('salva só os itens, sem o estado do painel', () => {
    cart().add(item)
    cart().setOpen(true)
    expect(JSON.parse(localStorage.getItem(KEY)!).state).toEqual({ items: [{ ...item, qty: 1 }] })
  })

  it('recupera itens válidos', async () => {
    expect(await restore(saved([{ ...item, qty: 2 }]))).toEqual([{ ...item, qty: 2 }])
  })

  it.each([
    ['preço negativo', { ...item, qty: 1, price: -1 }],
    ['preço em texto', { ...item, qty: 1, price: '4290' }],
    ['quantidade zero', { ...item, qty: 0 }],
    ['quantidade quebrada', { ...item, qty: 1.5 }],
    ['sem nome', { ...item, qty: 1, name: undefined }],
    ['nulo', null],
  ])('descarta item com formato inválido: %s', async (_caso, bad) => {
    const good = { ...other, qty: 1 }
    expect(await restore(saved([bad, good]))).toEqual([good])
  })

  it.each([
    ['items não é lista', saved('oi')],
    ['sem estado', '{}'],
  ])('abre vazio quando o conteúdo está corrompido: %s', async (_caso, raw) => {
    expect(await restore(raw)).toEqual([])
  })
})
