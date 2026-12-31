// @vitest-environment jsdom
import '../test/matchMedia'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { useConfigurator } from '../store/configurator'
import { Economy } from './Economy'

/** Valor mostrado ao lado de um rótulo da lista de resultados. */
const result = (label: string) => screen.getByText(label).nextElementSibling!.textContent!.replace(/\u00a0/g, ' ')

afterEach(cleanup)

it('recalcula a economia ao mover o slider e o prazo ao trocar o carregador', () => {
  render(<Economy />)
  // 1.200 km: R$ 704,73 de gasolina contra R$ 182,40 de energia
  expect(result('Economia por ano')).toBe('R$ 6.268')
  expect(result('O carregador se paga em')).toBe('9 meses')

  fireEvent.change(screen.getByLabelText('Quanto você roda por mês'), { target: { value: '2400' } })
  expect(result('Economia por ano')).toBe('R$ 12.536')
  expect(result('O carregador se paga em')).toBe('5 meses')

  act(() => useConfigurator.getState().setPower('22'))
  expect(result('O carregador se paga em')).toBe('6 meses')
})
