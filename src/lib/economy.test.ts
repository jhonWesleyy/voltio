import { describe, expect, it } from 'vitest'
import { calcEconomy } from './economy'

describe('calcEconomy', () => {
  // 1.100 km = 100 L de gasolina ou 176 kWh, números fáceis de conferir à mão
  const base = { km: 1100, fuel: 6, tariff: 1, chargerPrice: 4240 }

  it('calcula o custo mensal de gasolina e de energia', () => {
    const r = calcEconomy(base)
    expect(r.gasMonth).toBeCloseTo(600)
    expect(r.evMonth).toBeCloseTo(176)
  })

  it('projeta a economia para doze meses', () => {
    expect(calcEconomy(base).savingYear).toBeCloseTo(424 * 12)
  })

  it('arredonda o prazo de retorno para cima, em meses inteiros', () => {
    expect(calcEconomy({ ...base, chargerPrice: 4200 }).paybackMonths).toBe(10)
    expect(calcEconomy({ ...base, chargerPrice: 4300 }).paybackMonths).toBe(11)
  })

  it('nunca mostra um prazo menor que um mês', () => {
    expect(calcEconomy({ ...base, chargerPrice: 0 }).paybackMonths).toBe(1)
  })

  it('não se paga quando a energia custa mais que a gasolina', () => {
    const r = calcEconomy({ ...base, fuel: 1, tariff: 5 })
    expect(r.savingYear).toBe(0)
    expect(r.paybackMonths).toBe(Infinity)
  })

  it('não se paga quando o carro não roda', () => {
    expect(calcEconomy({ ...base, km: 0 })).toEqual({ gasMonth: 0, evMonth: 0, savingYear: 0, paybackMonths: Infinity })
  })
})
