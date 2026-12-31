// @vitest-environment jsdom
import '../test/matchMedia'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useCart } from '../store/cart'
import { AddToCartButton } from './AddToCartButton'
import { CartDrawer } from './CartDrawer'

const item = { id: 'home-11-volt-fosco', name: 'Voltio Home', variant: '11 kW, Verde volt, Fosco', price: 4290 }
const button = (name: string) => screen.getByRole('button', { name })
/** O Intl separa "R$" do número com espaço fixo. */
const text = () => document.body.textContent!.replace(/\u00a0/g, ' ')

beforeEach(() => {
  localStorage.clear()
  useCart.setState(useCart.getInitialState(), true)
})
afterEach(cleanup)

const openWithItem = async () => {
  const user = userEvent.setup()
  render(
    <>
      <AddToCartButton item={item} />
      <CartDrawer />
    </>,
  )
  await user.click(button('Adicionar ao carrinho'))
  act(() => useCart.getState().setOpen(true))
  return user
}

describe('painel do carrinho', () => {
  it('atualiza a quantidade e o total', async () => {
    const user = await openWithItem()
    expect(text()).toContain('TotalR$ 4.290')
    await user.click(button('Aumentar'))
    expect(text()).toContain('TotalR$ 8.580')
  })

  it('diminuir a última unidade remove o item e desativa o pedido', async () => {
    const user = await openWithItem()
    await user.click(button('Diminuir'))
    expect(useCart.getState().items).toEqual([])
    expect(button('Agendar visita técnica')).toHaveProperty('disabled', true)
    // o botão clicado sumiu: o foco não pode se perder
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }))
  })

  it('confirma a visita técnica e fecha com Esc', async () => {
    const user = await openWithItem()
    await user.click(button('Agendar visita técnica'))
    expect(text()).toContain('Visita solicitada.')
    expect(useCart.getState().items).toEqual([])
    await user.keyboard('{Escape}')
    expect(useCart.getState().open).toBe(false)
  })
})
