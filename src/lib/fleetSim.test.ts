import { describe, expect, it } from 'vitest'
import { createSim, EDGES, NODES, shortestFrom, type Sim } from './fleetSim'

const DT = 1 / 30
const run = (sim: Sim, seconds: number, check?: () => void) => {
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT)
    check?.()
  }
}
/** Deixa só um veículo, em rota e com a bateria pedida, para isolar a decisão. */
const only = (sim: Sim, id: string, soc: number) => {
  const v = sim.vehicles.find((x) => x.id === id)!
  sim.vehicles.splice(0, sim.vehicles.length, v)
  v.soc = soc
  return v
}

describe('mapa e menor caminho', () => {
  const streets = new Set(EDGES.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]))
  const length = (path: string[]) =>
    path.slice(1).reduce((n, b, i) => n + Math.hypot(NODES[path[i]].x - NODES[b].x, NODES[path[i]].y - NODES[b].y), 0)

  it('liga todos os cruzamentos por ruas que existem', () => {
    const { d, pathTo } = shortestFrom('0,0')
    for (const node of Object.keys(NODES)) {
      const path = pathTo(node)
      expect(path[0]).toBe('0,0')
      expect(path.at(-1)).toBe(node)
      path.slice(1).forEach((b, i) => expect(streets).toContain(`${path[i]}|${b}`))
      expect(length(path)).toBeCloseTo(d[node])
    }
  })

  it('não há atalho: nenhuma rua encurta uma distância já calculada', () => {
    for (const src of Object.keys(NODES)) {
      const { d } = shortestFrom(src)
      for (const [a, b] of EDGES) expect(Math.abs(d[a] - d[b])).toBeLessThanOrEqual(length([a, b]) + 1e-9)
    }
  })

  it('só atravessa o rio pelas pontes', () => {
    // 3,2 e 3,3 são vizinhos no mapa, mas o rio passa entre eles
    expect(shortestFrom('3,2').pathTo('3,3').length).toBeGreaterThan(2)
  })
})

describe('escolha da estação', () => {
  it('manda a van para a estação livre mais próxima', () => {
    const sim = createSim()
    const van = only(sim, 'VAN-014', 0.24)
    const free = sim.stationDistances(van).filter((o) => o.station.free > 0)
    const nearest = free.reduce((best, o) => (o.units < best.units ? o : best))
    sim.step(DT)
    expect(van.mode).toBe('toStation')
    expect(van.target).toBe(nearest.station.id)
    expect(van.path.at(-1)).toBe(nearest.station.node)
    expect(sim.events[0].text).toContain('VAN-014 com 24%')
  })

  it('não desvia enquanto a bateria está acima de 25%', () => {
    const sim = createSim()
    const van = only(sim, 'VAN-014', 0.4)
    sim.step(DT)
    expect(van.mode).toBe('route')
  })

  it('ignora estações fracas demais para o ônibus, mesmo que mais próximas', () => {
    const sim = createSim()
    const bus = only(sim, 'BUS-208', 0.2)
    bus.path = ['6,2', '7,2'] // sai de Vila Aurora, que só tem 60 kW
    sim.step(DT)
    expect(bus.mode).toBe('toStation')
    expect(sim.byId(bus.target)!.kw).toBeGreaterThanOrEqual(150)
  })

  it('segue em rota quando não há vaga e tenta de novo quando uma abre', () => {
    const sim = createSim()
    const van = only(sim, 'VAN-014', 0.2)
    sim.stations.forEach((s) => (s.free = 0))
    sim.step(DT)
    expect(van.mode).toBe('route')
    sim.byId('s3')!.free = 1
    sim.step(DT)
    expect(van).toMatchObject({ mode: 'toStation', target: 's3' })
  })

  it('recalcula a rota ao chegar numa estação que lotou', () => {
    const sim = createSim()
    const van = only(sim, 'VAN-014', 0.2)
    const full = sim.byId('s1')!
    van.mode = 'toStation'
    van.target = full.id
    van.path = [full.node]
    full.free = 0
    sim.step(DT)
    expect(van.mode).toBe('toStation')
    expect(van.target).not.toBe(full.id)
    expect(sim.events[0].text).toMatch(/^Voltio Centro lotou\. VAN-014 recalculou a rota/)
  })
})

describe('recarga', () => {
  it('ocupa a vaga ao chegar e a devolve com a bateria em 95%', () => {
    const sim = createSim()
    const van = only(sim, 'VAN-014', 0.2)
    const station = sim.byId('s1')!
    van.mode = 'toStation'
    van.target = station.id
    van.path = [station.node]
    sim.step(DT)
    expect(van.mode).toBe('charging')
    expect(station.free).toBe(2)

    van.soc = 0.949
    sim.step(DT)
    expect(van.mode).toBe('route')
    expect(van.soc).toBe(0.95)
    expect(van.target).toBeUndefined()
    expect(station.free).toBe(3)
  })
})

describe('simulação longa', () => {
  it('mantém bateria, vagas e rotas válidas por dez minutos', () => {
    const sim = createSim()
    const charged = new Set<string>()
    const broken: string[] = []
    run(sim, 600, () => {
      for (const s of sim.stations) {
        const taken = sim.vehicles.filter((v) => v.mode === 'charging' && v.target === s.id).length
        if (s.free < 0 || s.free + taken > s.slots) broken.push(`${s.name}: ${s.free} livres, ${taken} ocupadas`)
      }
      for (const v of sim.vehicles) {
        const { x, y } = sim.position(v)
        if (!(v.soc >= 0.03 && v.soc <= 0.95)) broken.push(`${v.id}: bateria ${v.soc}`)
        if (!Number.isFinite(x) || !Number.isFinite(y)) broken.push(`${v.id}: posição ${x}, ${y}`)
        if (v.mode === 'charging') charged.add(v.id)
      }
      if (sim.events.length > 4) broken.push('mais de 4 eventos')
    })
    expect(broken).toEqual([])
    expect([...charged].sort()).toEqual(['BUS-208', 'TRK-031', 'VAN-014'])
  })

  it('se repete igual em toda visita', () => {
    const [a, b] = [createSim(), createSim()]
    run(a, 120)
    run(b, 120)
    expect(a.vehicles).toEqual(b.vehicles)
    expect(a.events).toEqual(b.events)
  })
})

describe('tempo de chegada', () => {
  it('converte distância em minutos, com mínimo de um', () => {
    const sim = createSim()
    expect(sim.etaMin(800)).toBe(30) // 16 km a 32 km/h
    expect(sim.etaMin(0)).toBe(1)
  })

  it('a distância restante diminui conforme o veículo anda', () => {
    const sim = createSim()
    const van = only(sim, 'VAN-014', 0.9)
    const before = sim.remainingUnits(van)
    sim.step(DT)
    expect(sim.remainingUnits(van)).toBeCloseTo(before - van.speed * DT)
  })
})
