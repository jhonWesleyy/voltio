import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { RevealTitle } from '../components/RevealTitle'
import { prefersReducedMotion } from '../lib/gsap'
import {
  createSim, DISTRICTS, EDGES, KM_PER_UNIT, MAP_H, MAP_W, NODES, PARKS, RIVER, type SimVehicle,
} from '../lib/fleetSim'

const STATUS: Record<SimVehicle['mode'], string> = {
  route: 'Em rota',
  toStation: 'Indo recarregar',
  charging: 'Carregando',
}
const km = (units: number) => `${(units * KM_PER_UNIT).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km`

/** Camada fixa do mapa: rio, parques, ruas e nomes dos bairros. Desenhada uma vez. */
function MapBase() {
  return (
    <>
      <rect width={MAP_W} height={MAP_H} fill="#070c0b" />
      {PARKS.map((p) => (
        <g key={p.x}>
          <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="10" fill="#0d1f17" />
          {p.name && <text x={p.x + p.w / 2} y={p.y + p.h / 2 + 4} textAnchor="middle" fontSize="10" className="fill-muted">{p.name}</text>}
        </g>
      ))}
      <path d={RIVER} fill="none" stroke="#0c1c24" strokeWidth="26" strokeLinecap="round" />
      <path d={RIVER} fill="none" stroke="#12303d" strokeWidth="1.5" strokeDasharray="2 6" />
      {EDGES.map(([a, b]) => (
        <line key={`${a}${b}`} x1={NODES[a].x} y1={NODES[a].y} x2={NODES[b].x} y2={NODES[b].y} stroke="#18221f" strokeWidth="9" strokeLinecap="round" />
      ))}
      {EDGES.map(([a, b]) => (
        <line key={`c${a}${b}`} x1={NODES[a].x} y1={NODES[a].y} x2={NODES[b].x} y2={NODES[b].y} stroke="#24302c" strokeWidth="1" strokeDasharray="4 6" />
      ))}
      {DISTRICTS.map((d) => (
        <text key={d.name} x={d.x} y={d.y} fontSize="12" className="fill-muted" letterSpacing=".02em">{d.name}</text>
      ))}
    </>
  )
}

export function FleetMap() {
  const sim = useMemo(() => createSim(), [])
  const [, setFrame] = useState(0)
  const [selected, setSelected] = useState(sim.vehicles[1].id)
  const [playing, setPlaying] = useState(() => !prefersReducedMotion())
  const [visible, setVisible] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)

  // em telas estreitas o mapa rola na horizontal e precisa receber foco para rolar com as setas
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const ro = new ResizeObserver(() => setScrolls(el.scrollWidth > el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // só simula quando o painel está na tela
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '100px' })
    if (box.current) io.observe(box.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!playing || !visible) return
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      sim.step(dt)
      setFrame((f) => f + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [playing, visible, sim])

  const v = sim.vehicles.find((x) => x.id === selected)!
  const pos = sim.position(v)
  const nearby = sim.stationDistances(v)
  const target = sim.byId(v.target)
  const routeLeft = sim.remainingUnits(v)
  const rangeKm = (v.soc * v.batteryKwh) / v.kwhPerKm
  const routePoints = [pos, ...v.path.slice(1).map((n) => NODES[n])].map((p) => `${p.x},${p.y}`).join(' ')

  return (
    <section id="painel-frota" className="bg-ink pt-20 md:pt-28" aria-labelledby="painel-title">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <RevealTitle className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
          Cada veículo sabe onde está a próxima vaga livre.
        </RevealTitle>
        <p className="mt-4 max-w-xl text-muted md:text-lg">
          O Voltio Fleet acompanha a frota em tempo real. Quando a bateria fica abaixo de 25%, ele traça a rota até a estação livre mais próxima e refaz o caminho se ela lotar.
        </p>

        <div ref={box} className="mt-12 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          {/* mapa */}
          <div className="glass relative overflow-hidden rounded-panel p-2">
            <div
              ref={scroller}
              className="overflow-x-auto rounded-[26px] focus-visible:-outline-offset-2"
              data-lenis-prevent-touch
              {...(scrolls ? { tabIndex: 0, role: 'region', 'aria-label': 'Mapa da frota, role na horizontal' } : {})}
            >
            <svg
              viewBox={`0 0 ${MAP_W} ${MAP_H}`}
              className="block h-auto w-full min-w-[640px]"
              role="img"
              aria-label={`Mapa simulado de uma cidade com ${sim.stations.length} estações Voltio e ${sim.vehicles.length} veículos da frota. ${v.id} está ${STATUS[v.mode].toLowerCase()}, com ${Math.round(v.soc * 100)}% de bateria.`}
            >
              <MapBase />
              {/* rota do veículo selecionado */}
              {v.path.length > 1 && (
                <>
                  <polyline points={routePoints} fill="none" stroke="#3df5a0" strokeOpacity=".18" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
                  <polyline points={routePoints} fill="none" stroke="#3df5a0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={v.mode === 'toStation' ? undefined : '6 6'} />
                </>
              )}
              {/* estações */}
              {sim.stations.map((s) => {
                const p = NODES[s.node]
                const free = s.free > 0
                const isTarget = s.id === v.target
                return (
                  <g key={s.id} transform={`translate(${p.x} ${p.y})`}>
                    {isTarget && <circle r="20" fill="none" stroke="#3df5a0" strokeOpacity=".5" strokeWidth="1.5" />}
                    <rect x="-11" y="-11" width="22" height="22" rx="6" fill={free ? '#0f2a20' : '#2a1a12'} stroke={free ? '#3df5a0' : '#ff8a4c'} strokeWidth="1.5" />
                    <path d="M1.5-6.5-4.5 1.5H-.5L-1.5 6.5 4.5-1.5H.5z" fill={free ? '#3df5a0' : '#ff8a4c'} />
                    <text y="26" textAnchor="middle" fontSize="10" fill="#9aa9a4">{s.free}/{s.slots}</text>
                  </g>
                )
              })}
              {/* veículos */}
              {sim.vehicles.map((x) => {
                const p = sim.position(x)
                const sel = x.id === selected
                const low = x.soc < 0.25
                return (
                  <g key={x.id} transform={`translate(${p.x} ${p.y})`}>
                    {sel && <circle r="16" fill="#3df5a0" fillOpacity=".12" />}
                    <circle r={sel ? 8 : 6} fill={x.mode === 'charging' ? '#3df5a0' : '#eef3f1'} stroke={low ? '#ff8a4c' : '#050908'} strokeWidth="2.5" />
                    <text x={p.x > MAP_W - 60 ? -12 : 12} y="-10" textAnchor={p.x > MAP_W - 60 ? 'end' : 'start'} fontSize="10" fill={sel ? '#eef3f1' : '#7f8f89'}>{x.id}</text>
                  </g>
                )
              })}
            </svg>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pb-2 pt-3 text-xs text-muted">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] border border-volt" />Estação com vaga</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] border border-heat" />Lotada</span>
              <span>Mapa e cidade fictícios</span>
            </div>
          </div>

          {/* painel do veículo */}
          <div className="glass flex flex-col gap-5 rounded-panel p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 id="painel-title" className="font-display text-xl font-semibold">Voltio Fleet</h3>
              <Button variant="secondary" size="sm" onClick={() => setPlaying((p) => !p)}>
                {playing ? 'Pausar simulação' : 'Iniciar simulação'}
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Escolher veículo">
              {sim.vehicles.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={x.id === selected}
                  onClick={() => setSelected(x.id)}
                  className={`rounded-xl border px-2 py-2 text-left text-xs transition-colors ${
                    x.id === selected ? 'border-volt bg-volt/10' : 'border-edge hover:border-muted'
                  }`}
                >
                  <span className="block font-display text-sm font-semibold text-mist">{x.id}</span>
                  <span className="tabular-nums text-muted">{Math.round(x.soc * 100)}%</span>
                </button>
              ))}
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <p className="text-sm text-muted">{v.label}</p>
                <p className={`text-sm ${v.mode === 'route' ? 'text-muted' : 'text-volt'}`}>{STATUS[v.mode]}</p>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-2.5 flex-1 rounded-full bg-white/5" aria-hidden="true">
                  <div className={`h-full rounded-full ${v.soc < 0.25 ? 'bg-heat' : 'bg-volt'}`} style={{ width: `${v.soc * 100}%` }} />
                </div>
                <span className="w-12 text-right font-display text-xl font-semibold tabular-nums">{Math.round(v.soc * 100)}%</span>
              </div>
              <p className="mt-1 text-xs text-muted">Autonomia restante de cerca de {Math.round(rangeKm)} km</p>
            </div>

            <div className="rounded-2xl border border-white/5 bg-ink/50 p-4">
              {target ? (
                <>
                  <p className="text-xs text-muted">{v.mode === 'charging' ? 'Carregando em' : 'Destino de recarga'}</p>
                  <p className="mt-1 font-display text-lg font-semibold">{target.name}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-xs text-muted">
                    <div>
                      <dt>Potência</dt>
                      <dd className="mt-0.5 font-display text-base font-semibold text-mist">{target.kw} kW</dd>
                    </div>
                    <div>
                      <dt>{v.mode === 'charging' ? 'Vagas livres' : 'Distância'}</dt>
                      <dd className="mt-0.5 font-display text-base font-semibold text-mist tabular-nums">
                        {v.mode === 'charging' ? `${target.free} de ${target.slots}` : km(routeLeft)}
                      </dd>
                    </div>
                    <div>
                      <dt>{v.mode === 'charging' ? 'Até 95%' : 'Chegada'}</dt>
                      <dd className="mt-0.5 font-display text-base font-semibold text-mist tabular-nums">
                        {v.mode === 'charging'
                          ? `${Math.max(1, Math.round(((0.95 - v.soc) * v.batteryKwh) / target.kw * 60))} min`
                          : `${sim.etaMin(routeLeft)} min`}
                      </dd>
                    </div>
                  </dl>
                </>
              ) : (
                <>
                  <p className="text-xs text-muted">Bateria acima de 25%. Estações livres e compatíveis mais perto:</p>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {nearby.filter((n) => n.station.free > 0 && n.station.kw >= v.minKw).slice(0, 3).map((n) => (
                      <li key={n.station.id} className="flex justify-between gap-3">
                        <span>{n.station.name}</span>
                        <span className="tabular-nums text-muted">{km(n.units)}, {n.station.kw} kW</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div>
              <p className="text-xs text-muted">Últimos eventos</p>
              <ul className="mt-2 space-y-1.5 text-sm" aria-live="polite">
                {sim.events.length === 0 && <li className="text-muted">Nada ainda. Os eventos aparecem aqui conforme a frota roda.</li>}
                {sim.events.slice(0, 3).map((e) => (
                  <li key={`${e.at}${e.text}`} className="leading-snug">{e.text}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
