import { describe, expect, it } from 'vitest'
import { energyPerVehicle, planFleet } from './fleetPlan'

describe('energyPerVehicle', () => {
  it('inclui as perdas da recarga', () => {
    // 230 km × 1,2 kWh/km = 276 kWh na bateria, 300 kWh na tomada
    expect(energyPerVehicle('bus', 230)).toBeCloseTo(300)
  })
})

describe('planFleet', () => {
  const base = { kind: 'bus', count: 40, km: 230, hours: 8 } as const

  it('soma a energia de toda a frota', () => {
    expect(planFleet(base).total).toBeCloseTo(12_000)
  })

  it('arredonda os carregadores para cima', () => {
    // 12.000 kWh ÷ (150 kW × 8 h) = 10; um pouco mais de rodagem já pede o 11º
    expect(planFleet({ ...base, km: 229 }).chargers).toBe(10)
    expect(planFleet({ ...base, km: 231 }).chargers).toBe(11)
  })

  it('pede pelo menos um carregador e nunca mais que um por veículo', () => {
    expect(planFleet({ kind: 'van', count: 1, km: 50, hours: 12 }).chargers).toBe(1)
    expect(planFleet({ ...base, count: 2, km: 500, hours: 4 }).chargers).toBe(2)
  })

  it('compara o pico com e sem gestão de carga', () => {
    const r = planFleet(base)
    expect(r.peakRaw).toBe(6000)
    expect(r.peakManaged).toBeCloseTo(1500)
  })

  it('limita o pico com gestão ao pico sem gestão', () => {
    const r = planFleet({ ...base, km: 500, hours: 4 })
    expect(r.peakManaged).toBe(r.peakRaw)
  })

  it('estima o diesel e o CO₂ evitados em 300 dias por ano', () => {
    // 10 caminhões × 250 km × 300 dias ÷ 2,5 km/L
    const r = planFleet({ kind: 'truck', count: 10, km: 250, hours: 8 })
    expect(r.dieselYear).toBeCloseTo(300_000)
    expect(r.co2Year).toBeCloseTo(780)
  })
})
