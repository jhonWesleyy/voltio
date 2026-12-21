/**
 * Simulação do painel Voltio Fleet: uma cidade fictícia em grafo (cruzamentos
 * e ruas), estações com vagas que variam e veículos que rodam, gastam bateria
 * e procuram a estação livre mais próxima pelo caminho mais curto (Dijkstra).
 * Não depende de React: o componente só chama step() e lê o estado.
 */

export type NodeId = string
export type Point = { x: number; y: number }

const COLS = 8
const ROWS = 5
export const MAP_W = 800
export const MAP_H = 500
/** Escala do mapa: 1 unidade = 20 m, o mapa inteiro tem uns 16 km de largura. */
export const KM_PER_UNIT = 0.02
const AVG_KMH = 32 // velocidade média urbana usada no tempo de chegada

export const RIVER = 'M0 300 C 150 268, 260 334, 400 302 S 650 278, 800 312'
export const PARKS = [
  { x: 366, y: 166, w: 68, h: 66, name: 'Parque' },
  { x: 566, y: 366, w: 68, h: 66, name: '' },
]
export const DISTRICTS = [
  { x: 90, y: 112, name: 'Centro' },
  { x: 430, y: 30, name: 'Porto Novo' },
  { x: 668, y: 205, name: 'Vila Aurora' },
  { x: 80, y: 485, name: 'Distrito Industrial' },
]

const id = (i: number, j: number): NodeId => `${i},${j}`
const jitter = (i: number, j: number) => ((i * 37 + j * 53) % 17) - 8

export const NODES: Record<NodeId, Point> = {}
for (let i = 0; i < COLS; i++)
  for (let j = 0; j < ROWS; j++) NODES[id(i, j)] = { x: 50 + i * 100 + jitter(i, j), y: 50 + j * 100 + jitter(j, i) * 0.6 }

/** Ruas. O rio passa entre as linhas 2 e 3, então só algumas verticais cruzam (pontes). */
export const EDGES: [NodeId, NodeId][] = []
const BRIDGES = new Set([1, 4, 6])
const CLOSED = new Set(['5,3|6,3', '1,0|1,1'])
for (let i = 0; i < COLS; i++)
  for (let j = 0; j < ROWS; j++) {
    if (i < COLS - 1 && !CLOSED.has(`${id(i, j)}|${id(i + 1, j)}`)) EDGES.push([id(i, j), id(i + 1, j)])
    if (j < ROWS - 1 && !CLOSED.has(`${id(i, j)}|${id(i, j + 1)}`) && (j !== 2 || BRIDGES.has(i))) EDGES.push([id(i, j), id(i, j + 1)])
  }
// avenida diagonal
for (let k = 0; k < 4; k++) EDGES.push([id(k, 4 - k), id(k + 1, 3 - k)])

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const ADJ: Record<NodeId, { to: NodeId; w: number }[]> = {}
for (const [a, b] of EDGES) {
  const w = dist(NODES[a], NODES[b])
  ;(ADJ[a] ??= []).push({ to: b, w })
  ;(ADJ[b] ??= []).push({ to: a, w })
}

/** Dijkstra a partir de um nó: distância e nó anterior para todo o grafo. */
export function shortestFrom(src: NodeId) {
  const d: Record<NodeId, number> = { [src]: 0 }
  const prev: Record<NodeId, NodeId | undefined> = {}
  const open = new Set<NodeId>([src])
  const done = new Set<NodeId>()
  while (open.size) {
    let u: NodeId | undefined
    for (const n of open) if (u === undefined || d[n] < d[u]) u = n
    open.delete(u!)
    done.add(u!)
    for (const { to, w } of ADJ[u!] ?? []) {
      if (done.has(to)) continue
      const nd = d[u!] + w
      if (nd < (d[to] ?? Infinity)) {
        d[to] = nd
        prev[to] = u
        open.add(to)
      }
    }
  }
  const pathTo = (t: NodeId) => {
    const path: NodeId[] = []
    for (let n: NodeId | undefined = t; n !== undefined; n = prev[n]) path.unshift(n)
    return path[0] === src ? path : [src]
  }
  return { d, pathTo }
}

export type Station = { id: string; node: NodeId; name: string; kw: number; slots: number; free: number; note?: string }
export type Mode = 'route' | 'toStation' | 'charging'
export type FleetKindSim = 'van' | 'bus' | 'truck'
export type SimVehicle = {
  id: string
  kind: FleetKindSim
  label: string
  batteryKwh: number
  kwhPerKm: number
  minKw: number // potência mínima de estação que faz sentido para o veículo
  speed: number // unidades por segundo de simulação
  drain: number // fração de bateria por unidade (acelerada para a demo)
  soc: number
  mode: Mode
  path: NodeId[] // posição atual entre path[0] e path[1]
  t: number // 0 a 1 no trecho atual
  target?: string // estação
}
export type SimEvent = { at: number; text: string }

export function createSim() {
  const stations: Station[] = [
    { id: 's1', node: '1,1', name: 'Voltio Centro', kw: 150, slots: 6, free: 3 },
    { id: 's2', node: '4,0', name: 'Porto Novo', kw: 350, slots: 4, free: 1 },
    { id: 's3', node: '6,2', name: 'Vila Aurora', kw: 60, slots: 8, free: 5 },
    { id: 's4', node: '2,4', name: 'Distrito Industrial', kw: 350, slots: 6, free: 2 },
    { id: 's5', node: '5,4', name: 'Terminal Sul', kw: 450, slots: 3, free: 1, note: 'pantógrafo' },
    { id: 's6', node: '7,0', name: 'Garagem Leste', kw: 150, slots: 10, free: 6 },
    { id: 's7', node: '3,2', name: 'Parque das Águas', kw: 60, slots: 4, free: 0 },
  ]
  const vehicles: SimVehicle[] = [
    { id: 'VAN-014', kind: 'van', label: 'Van de entrega', batteryKwh: 80, kwhPerKm: 0.3, minKw: 60, speed: 70, drain: 0.00034, soc: 0.41, mode: 'route', path: ['0,0', '1,0'], t: 0 },
    { id: 'BUS-208', kind: 'bus', label: 'Ônibus urbano', batteryKwh: 350, kwhPerKm: 1.2, minKw: 150, speed: 52, drain: 0.00026, soc: 0.33, mode: 'route', path: ['7,4', '6,4'], t: 0 },
    { id: 'TRK-031', kind: 'truck', label: 'Caminhão pesado', batteryKwh: 540, kwhPerKm: 1.3, minKw: 150, speed: 60, drain: 0.0003, soc: 0.58, mode: 'route', path: ['3,3', '4,3'], t: 0 },
  ]
  const events: SimEvent[] = []
  let clock = 0
  let nextShuffle = 3
  // gerador determinístico, para a demo se comportar igual em toda visita
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const nodeIds = Object.keys(NODES)
  const byId = (sid?: string) => stations.find((s) => s.id === sid)
  const log = (text: string) => {
    events.unshift({ at: clock, text })
    events.length = Math.min(events.length, 4)
  }

  const position = (v: SimVehicle): Point => {
    const a = NODES[v.path[0]]
    const b = NODES[v.path[1] ?? v.path[0]]
    return { x: a.x + (b.x - a.x) * v.t, y: a.y + (b.y - a.y) * v.t }
  }

  /** Distância por rua até cada estação, a partir do próximo cruzamento. */
  const stationDistances = (v: SimVehicle) => {
    const from = v.path[1] ?? v.path[0]
    const { d, pathTo } = shortestFrom(from)
    const here = position(v)
    const toNext = dist(here, NODES[from])
    return stations
      .map((s) => ({ station: s, units: (d[s.node] ?? Infinity) + toNext, path: pathTo(s.node) }))
      .sort((a, b) => a.units - b.units)
  }

  const goTo = (v: SimVehicle, path: NodeId[]) => {
    // termina o trecho atual e segue o novo caminho a partir do próximo cruzamento
    v.path = v.path.length > 1 ? [v.path[0], ...path] : path
    if (v.path.length > 1 && v.path[0] === v.path[1]) v.path.shift()
  }

  const sendToStation = (v: SimVehicle, reason: 'low' | 'full') => {
    const options = stationDistances(v).filter((o) => o.station.free > 0 && o.station.kw >= v.minKw && o.station.id !== (reason === 'full' ? v.target : undefined))
    const best = options[0]
    if (!best) return
    const prevName = byId(v.target)?.name
    v.mode = 'toStation'
    v.target = best.station.id
    goTo(v, best.path)
    log(
      reason === 'low'
        ? `${v.id} com ${Math.round(v.soc * 100)}%: rota para ${best.station.name}, ${(best.units * KM_PER_UNIT).toFixed(1).replace('.', ',')} km`
        : `${prevName} lotou. ${v.id} recalculou a rota para ${best.station.name}`,
    )
  }

  const newDestination = (v: SimVehicle) => {
    const from = v.path[v.path.length - 1]
    const { pathTo } = shortestFrom(from)
    let dest = from
    while (dest === from) dest = nodeIds[Math.floor(rand() * nodeIds.length)]
    v.path = pathTo(dest)
    v.t = 0
  }

  function step(dt: number) {
    clock += dt
    if (clock >= nextShuffle) {
      nextShuffle = clock + 2.5
      for (const s of stations) {
        if (rand() > 0.35) continue
        const taken = vehicles.filter((v) => v.mode === 'charging' && v.target === s.id).length
        const delta = rand() > 0.5 ? 1 : -1
        s.free = Math.max(0, Math.min(s.slots - taken, s.free + delta))
      }
      for (const v of vehicles) if (v.mode === 'toStation' && (byId(v.target)?.free ?? 0) === 0) sendToStation(v, 'full')
    }

    for (const v of vehicles) {
      if (v.mode === 'charging') {
        const s = byId(v.target)!
        v.soc = Math.min(0.95, v.soc + dt * (0.02 + (s.kw / 450) * 0.09))
        if (v.soc >= 0.95) {
          s.free = Math.min(s.slots, s.free + 1)
          v.mode = 'route'
          v.target = undefined
          log(`${v.id} carregado em ${s.name}, voltou para a rota`)
          newDestination(v)
        }
        continue
      }
      let move = v.speed * dt
      while (move > 0 && v.path.length > 1) {
        const a = NODES[v.path[0]]
        const b = NODES[v.path[1]]
        const len = dist(a, b)
        const left = (1 - v.t) * len
        const used = Math.min(left, move)
        v.t += used / len
        v.soc = Math.max(0.03, v.soc - used * v.drain)
        move -= used
        if (v.t >= 0.999) {
          v.path.shift()
          v.t = 0
        }
      }
      if (v.path.length <= 1) {
        if (v.mode === 'toStation') {
          const s = byId(v.target)!
          if (s.free > 0) {
            s.free -= 1
            v.mode = 'charging'
            log(`${v.id} começou a carregar em ${s.name}, ${s.kw} kW`)
          } else sendToStation(v, 'full')
        } else newDestination(v)
      }
      if (v.mode === 'route' && v.soc < 0.25) sendToStation(v, 'low')
    }
  }

  const remainingUnits = (v: SimVehicle) => {
    if (v.path.length < 2) return 0
    let u = (1 - v.t) * dist(NODES[v.path[0]], NODES[v.path[1]])
    for (let k = 1; k < v.path.length - 1; k++) u += dist(NODES[v.path[k]], NODES[v.path[k + 1]])
    return u
  }
  const etaMin = (units: number) => Math.max(1, Math.round(((units * KM_PER_UNIT) / AVG_KMH) * 60))

  return { stations, vehicles, events, step, position, stationDistances, remainingUnits, etaMin, byId }
}
export type Sim = ReturnType<typeof createSim>
