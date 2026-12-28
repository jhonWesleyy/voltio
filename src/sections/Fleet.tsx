import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Fleet3D } from '../components/Product3D'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { OptionCard } from '../components/OptionCard'
import { RangeField } from '../components/RangeField'
import { SettledStatus } from '../components/SettledStatus'
import { RevealTitle } from '../components/RevealTitle'
import { motion } from '../lib/motion'
import { scrollToTarget } from '../lib/smoothScroll'
import { StageMeter } from '../components/StageMeter'
import {
  alignToSteps, gsap, sceneMode, ScrollTrigger, stepsToStory, storyTrigger, useGSAP, SCENE_CONDITIONS, type SceneMode,
} from '../lib/gsap'

/**
 * Valores típicos da categoria, arredondados e sem marca. Servem para mostrar
 * a ordem de grandeza, não para dimensionar um projeto real.
 */
export const FLEET = {
  van: {
    name: 'Van de entrega', short: 'Van', battery: 80, kwhPerKm: 0.3, kmDay: 150, depotKw: 60, kmPerLiter: 9,
    where: 'no assoalho', extra: 'Recarga na base durante a noite',
  },
  bus: {
    name: 'Ônibus urbano de 12 m', short: 'Ônibus', battery: 350, kwhPerKm: 1.2, kmDay: 220, depotKw: 150, kmPerLiter: 2.3,
    where: 'no teto', extra: 'Pantógrafo no terminal para completar em minutos',
  },
  truck: {
    name: 'Caminhão pesado', short: 'Caminhão', battery: 540, kwhPerKm: 1.3, kmDay: 300, depotKw: 350, kmPerLiter: 2.5,
    where: 'nas laterais do chassi', extra: 'Na estrada, padrão MCS de até 3,75\u00a0MW',
  },
} as const
type Kind = keyof typeof FLEET
const KINDS: Kind[] = ['van', 'bus', 'truck']
/** Em que ponto da animação começa cada texto de STEPS, mais o fim. */
const STOPS = [0, 0.1, 1 / 3, 1 / 3 + 0.1, 2 / 3, 2 / 3 + 0.1, 1]
const CHARGE_EFF = 0.92 // perdas da conversão AC/DC até a bateria

const STEPS: { kind: Kind; title: string; body: string }[] = [
  { kind: 'van', title: 'Vans de entrega rodam a cidade e dormem na base.', body: 'Rota previsível e volta garantida para a garagem. É o caso mais simples de eletrificar.' },
  { kind: 'van', title: 'A bateria fica no assoalho, sem roubar espaço de carga.', body: 'O baú mantém o mesmo volume. Uma noite na garagem cobre o dia seguinte com folga.' },
  { kind: 'bus', title: 'O ônibus urbano roda o dia todo e volta para a garagem.', body: 'Trajeto fixo, paradas conhecidas e nenhum ronco de motor nos corredores da cidade.' },
  { kind: 'bus', title: 'No ônibus, as baterias vão no teto.', body: 'Assim o piso continua baixo para a entrada dos passageiros. O pantógrafo no teto completa a carga no terminal.' },
  { kind: 'truck', title: 'Caminhões pesados são os que mais gastam diesel.', body: 'Por isso é neles que a troca economiza mais por veículo.' },
  { kind: 'truck', title: 'As baterias ficam nas laterais do chassi.', body: 'Na garagem, recarga em corrente contínua de alta potência. Na estrada, carregadores de megawatts.' },
]

const num = (v: number, d = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d })
const fmtHours = (h: number) => {
  const total = Math.max(1, Math.round(h * 60))
  const hh = Math.floor(total / 60)
  const mm = total % 60
  return hh ? `${hh}h${mm ? String(mm).padStart(2, '0') : ''}` : `${mm} min`
}

/** Silhuetas estáticas para quando o WebGL não está disponível. */
function FleetIllustration({ kind }: { kind: Kind }) {
  const box = { van: [60, 90, 240, 70], bus: [20, 70, 360, 90], truck: [20, 60, 300, 100] }[kind]
  return (
    <svg viewBox="0 0 400 200" className="h-full w-full" role="img" aria-label={`${FLEET[kind].name}, bateria ${FLEET[kind].where}`}>
      <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} rx="10" fill="#d9e2dd" opacity=".16" stroke="#3df5a0" />
      <rect x={box[0] + 30} y={box[1] + box[3] - 14} width={box[2] - 60} height="10" rx="2" fill="#3df5a0" />
      <circle cx={box[0] + 40} cy={box[1] + box[3] + 12} r="16" fill="#0d0f0e" stroke="#59645f" />
      <circle cx={box[0] + box[2] - 40} cy={box[1] + box[3] + 12} r="16" fill="#0d0f0e" stroke="#59645f" />
    </svg>
  )
}

/** Números do veículo. Com `live`, mostra também a carga conforme o scroll. */
function FleetPanel({ kind, live = false }: { kind: Kind; live?: boolean }) {
  const v = FLEET[kind]
  const daily = (v.kmDay * v.kwhPerKm) / CHARGE_EFF
  return (
    <div className="glass mt-2 rounded-panel-sm p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold">{v.name}</p>
        <p className="text-xs text-muted">bateria {v.where}</p>
      </div>
      {live && (
        <div className="mt-3 flex items-center gap-3">
          <div className="relative h-7 flex-1 rounded-md border border-line p-0.5" aria-hidden="true">
            <div data-charge-bar className="h-full origin-left rounded-[4px] bg-volt" style={{ transform: 'scaleX(0)' }} />
            <span className="absolute -right-1.5 top-1/2 h-3 w-1 -translate-y-1/2 rounded-r bg-line" />
          </div>
          <span data-charge className="w-14 text-right font-display text-xl font-bold tabular-nums">0%</span>
        </div>
      )}
      <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-muted">Bateria</dt>
          <dd className="font-display text-lg font-semibold">{v.battery} kWh</dd>
        </div>
        <div>
          <dt className="text-muted">Roda por dia</dt>
          <dd className="font-display text-lg font-semibold">~{v.kmDay} km</dd>
        </div>
        <div>
          <dt className="text-muted">Repõe o dia em</dt>
          <dd className="font-display text-lg font-semibold">{fmtHours(daily / v.depotKw)}</dd>
        </div>
      </dl>
      <p className="mt-3 hidden text-xs text-muted sm:block">
        Com um Voltio Depot de {v.depotKw} kW. {v.extra}. Valores típicos da categoria, ilustrativos.
      </p>
      <a
        href="#frotas-plano"
        onClick={(e) => (e.preventDefault(), scrollToTarget('#frotas-plano'))}
        className="mt-3 hidden items-center text-sm font-semibold text-volt sm:inline-flex underline-offset-4 hover:underline pointer-coarse:min-h-11"
      >
        Dimensionar a minha frota
      </a>
    </div>
  )
}

export function Fleet() {
  const root = useRef<HTMLElement>(null)
  const st = useRef<ScrollTrigger | null>(null)
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState<SceneMode>('static')
  const pinned = mode === 'pin'
  const kind = STEPS[step].kind
  // os textos mudam de altura com o modo: as posições do scroll precisam ser refeitas
  useEffect(() => ScrollTrigger.refresh(), [mode])

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      const showCharge = (c: number) => {
        root.current!.querySelectorAll('[data-charge]').forEach((el) => (el.textContent = `${Math.round(c * 100)}%`))
        root.current!.querySelectorAll<HTMLElement>('[data-charge-bar]').forEach((el) => (el.style.transform = `scaleX(${c})`))
      }
      const f = motion.fleet
      const clamp = gsap.utils.clamp(0, 1)

      /** Cada veículo ocupa um terço do scroll: exterior, raio-x, carga e troca. */
      const play = (p: number) => {
        const seg = Math.min(p * 3, 2.9999)
        const i = Math.floor(seg)
        const local = seg - i
        const travel = i < 2 ? gsap.parseEase('power2.inOut')(clamp((local - 0.86) / 0.14)) : 0
        f.pos = i + travel
        KINDS.forEach((k, j) => {
          const s = f[k]
          if (j < i) s.xray = s.charge = 1
          else if (j > i) s.xray = s.charge = 0
          else {
            s.xray = clamp((local - 0.18) / 0.25)
            s.charge = clamp((local - 0.38) / 0.45)
          }
        })
        setStep(i * 2 + (local < 0.3 ? 0 : 1))
        showCharge(f[KINDS[i]].charge)
      }

      mm.add(SCENE_CONDITIONS, (ctx) => {
        const m = sceneMode(ctx)
        setMode(m)
        // sem animação: veículos já em raio-x e carregados, e os textos ficam em fluxo
        if (m === 'static') {
          KINDS.forEach((k) => (f[k].xray = f[k].charge = 1))
          showCharge(1)
          return () => {
            KINDS.forEach((k) => (f[k].xray = f[k].charge = 0))
            showCharge(0)
          }
        }
        root.current?.classList.add(m === 'pin' ? 'is-pinned' : 'is-sticky')
        st.current = ScrollTrigger.create(
          m === 'pin'
            ? {
                trigger: root.current,
                pin: true,
                start: 'top top',
                end: () => `+=${window.innerHeight * 6}`,
                scrub: true,
                invalidateOnRefresh: true,
                onUpdate: (self) => play(self.progress),
              }
            : { ...storyTrigger(root.current!.querySelector('.story')!), onUpdate: (self) => play(alignToSteps(self.progress, STOPS)) },
        )
        return () => {
          root.current?.classList.remove('is-pinned', 'is-sticky')
          st.current = null
          play(0)
        }
      })
    },
    { scope: root },
  )

  const pick = (k: Kind) => {
    const i = KINDS.indexOf(k)
    if (st.current) {
      const s = st.current
      const q = (i + 0.8) / 3
      scrollToTarget(s.start + (s.end - s.start) * (mode === 'sticky' ? stepsToStory(q, STOPS) : q))
      return
    }
    motion.fleet.pos = i
    setStep(i * 2 + 1)
  }

  return (
    <section ref={root} id="frotas" className="group relative overflow-clip bg-deep" aria-labelledby="frotas-title">
      <div className="story-grid mx-auto grid max-w-7xl gap-6 px-5 py-20 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)] md:px-8 group-[.is-pinned]:h-svh group-[.is-pinned]:grid-rows-[38%_1fr] group-[.is-pinned]:py-0 group-[.is-pinned]:pt-20 md:group-[.is-pinned]:grid-rows-1">
        <div className="stage relative order-1 h-[300px] [--stage:var(--color-deep)] group-[.is-pinned]:h-auto md:order-2 md:h-[560px]">
          <Fleet3D label={`${FLEET[kind].name} em 3D, com a bateria ${FLEET[kind].where}`} className="absolute inset-0 h-full w-full" fallback={<FleetIllustration kind={kind} />} />
          <StageMeter name={FLEET[kind].name} />
        </div>

        <div className="order-2 flex flex-col justify-center md:order-1">
          <h2 id="frotas-title" className="mb-4 text-sm text-muted">Frotas de empresas e do setor público</h2>
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Escolher veículo da frota">
            {KINDS.map((k) => (
              <Chip key={k} pressed={kind === k} onClick={() => pick(k)}>{FLEET[k].short}</Chip>
            ))}
            <span className="hidden self-center text-xs text-muted pointer-coarse:block">Arraste o modelo para girar</span>
          </div>

          <div className="story relative space-y-6 pb-4 group-[.is-pinned]:min-h-[150px] group-[.is-pinned]:space-y-0 group-[.is-pinned]:pb-0 md:group-[.is-pinned]:min-h-[200px]">
            {STEPS.map((s, i) => (
              <article
                key={s.title}
                hidden={mode === 'static' && s.kind !== kind}
                className={
                  pinned
                    ? `absolute inset-x-0 top-0 transition-all duration-500 ${
                        i === step ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
                      }`
                    : undefined
                }
              >
                <h3 className="font-display text-2xl font-bold leading-tight md:text-4xl">{s.title}</h3>
                <p className="mt-3 max-w-md text-sm text-muted md:text-base">{s.body}</p>
                {/* com o 3D fixo, os números de cada veículo vêm logo após o seu raio-x */}
                {mode === 'sticky' && i % 2 === 1 && <div className="mt-5"><FleetPanel kind={s.kind} /></div>}
              </article>
            ))}
          </div>

          {mode !== 'sticky' && <FleetPanel kind={kind} live />}
        </div>
      </div>
    </section>
  )
}

/** Dimensionamento rápido da garagem: energia por noite, carregadores e pico de demanda. */
export function FleetPlanner() {
  const [kind, setKind] = useState<Kind>('bus')
  const [count, setCount] = useState(40)
  const [km, setKm] = useState<number>(FLEET.bus.kmDay)
  const [hours, setHours] = useState(8)
  const [sent, setSent] = useState(false)
  const done = useRef<HTMLDivElement>(null)
  // o formulário sai da tela; o foco vai para a confirmação, que é lida em seguida
  useEffect(() => {
    if (sent) done.current?.focus()
  }, [sent])
  const v = FLEET[kind]

  const choose = (k: Kind) => {
    setKind(k)
    setKm(FLEET[k].kmDay)
  }

  const perVehicle = (km * v.kwhPerKm) / CHARGE_EFF
  const total = perVehicle * count
  const chargers = Math.min(count, Math.max(1, Math.ceil(total / (v.depotKw * hours))))
  // sem gestão: um carregador por vaga e todos começam juntos quando a frota chega
  const peakRaw = count * v.depotKw
  const peakManaged = Math.min(peakRaw, total / hours)
  const dieselYear = (count * km * 300) / v.kmPerLiter
  const co2Year = (dieselYear * 2.6) / 1000

  const energy = total >= 1000 ? `${num(total / 1000, 1)} MWh` : `${num(total)} kWh`
  const units = `${chargers} ${chargers === 1 ? 'unidade' : 'unidades'}`

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setSent(true)
  }

  return (
    <section id="frotas-plano" className="horizon bg-ink py-20 md:py-28" aria-labelledby="plano-title">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <RevealTitle className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
          Quanta energia a sua garagem precisa à noite.
        </RevealTitle>
        <p className="mt-4 max-w-xl text-muted md:text-lg">
          A linha Voltio Depot atende garagens de empresas privadas, concessionárias de transporte e órgãos públicos. Informe a frota e veja a ordem de grandeza do projeto.
        </p>

        <div className="mt-12 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="glass rounded-panel p-6 md:p-8">
            <h3 id="plano-title" className="font-display text-xl font-semibold">Dimensione a frota</h3>
            <fieldset className="mt-6">
              <legend className="mb-2 text-sm text-muted">Tipo de veículo</legend>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2">
                {KINDS.map((k) => (
                  <OptionCard key={k} name="frota-tipo" align="center" checked={kind === k} onChange={() => choose(k)}>{FLEET[k].short}</OptionCard>
                ))}
              </div>
            </fieldset>
            <div className="mt-6 space-y-6">
              <RangeField label="Veículos na garagem" value={count} min={1} max={300} step={1} onChange={setCount} format={(n) => num(n)} />
              <RangeField label="Quanto cada um roda por dia" value={km} min={50} max={500} step={10} onChange={setKm} format={(n) => `${num(n)} km`} />
              <RangeField label="Tempo parado para recarga" value={hours} min={4} max={12} step={1} onChange={setHours} format={(n) => `${n} horas`} />
            </div>

            <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 border-t max-[359px]:grid-cols-1 border-white/5 pt-6">
              <div>
                <dt className="text-sm text-muted">Energia por noite</dt>
                <dd className="mt-1 font-display text-3xl font-semibold tabular-nums md:text-4xl">
                  {energy}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Mínimo de Voltio Depot de {v.depotKw} kW</dt>
                <dd className="mt-1 font-display text-3xl font-semibold tabular-nums md:text-4xl">
                  {units}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">Diesel que deixa de queimar</dt>
                <dd className="mt-1 font-display text-3xl font-semibold tabular-nums text-volt md:text-4xl">
                  {dieselYear >= 1e6 ? `${num(dieselYear / 1e6, 1)} mi` : `${num(dieselYear / 1000)} mil`} L/ano
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted">CO₂ do escapamento evitado</dt>
                <dd className="mt-1 font-display text-3xl font-semibold tabular-nums md:text-4xl">{num(co2Year)} t/ano</dd>
              </div>
            </dl>

            <SettledStatus text={`Energia por noite: ${energy}. Mínimo de ${units} de ${v.depotKw} kW.`} />

            <div className="mt-8">
              <p className="text-sm text-muted">Pico de demanda na garagem</p>
              <div className="mt-3 space-y-3" aria-hidden="true">
                {[
                  { who: 'Um carregador por vaga, todos juntos', v: peakRaw, cls: 'bg-heat' },
                  { who: 'Com gestão de carga Voltio', v: peakManaged, cls: 'bg-volt' },
                ].map((b) => (
                  <div key={b.who} className="text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-muted">{b.who}</span>
                      <span className="font-display font-semibold tabular-nums">{b.v >= 1000 ? `${num(b.v / 1000, 1)} MW` : `${num(b.v)} kW`}</span>
                    </div>
                    <span className="mt-1.5 block h-2.5 rounded-full bg-white/5">
                      <span className={`block h-full rounded-full ${b.cls} transition-[width] duration-500`} style={{ width: `${(b.v / peakRaw) * 100}%` }} />
                    </span>
                  </div>
                ))}
              </div>
              <p className="sr-only">
                Pico de {num(peakRaw)} kW com todos ligados ao mesmo tempo e {num(peakManaged)} kW com gestão de carga.
              </p>
            </div>
            <p className="mt-6 text-xs leading-relaxed text-muted">
              Premissas: {num(v.kwhPerKm * 100)} kWh a cada 100 km, {Math.round(CHARGE_EFF * 100)}% de eficiência na recarga, 300 dias de operação por ano,
              diesel a {num(v.kmPerLiter, 1)} km/L e 2,6 kg de CO₂ por litro. A gestão de carga distribui a recarga pela janela disponível e evita contratar demanda que só seria usada por alguns minutos.
            </p>
          </div>

          <div className="glass flex flex-col self-start rounded-panel p-6 md:p-8">
            <h3 className="font-display text-xl font-semibold">Fale com um especialista em frotas</h3>
            <p className="mt-2 text-sm text-muted">
              Levamos o estudo de demanda, o projeto elétrico e a operação. Para órgãos públicos, preparamos a documentação técnica para o processo de compra.
            </p>
            {sent ? (
              <div ref={done} tabIndex={-1} className="mt-8 flex flex-1 flex-col items-start justify-center gap-2">
                <p className="font-display text-2xl font-semibold">Pedido enviado.</p>
                <p className="text-muted">
                  Um especialista entra em contato em até um dia útil com o estudo para {count} {count === 1 ? FLEET[kind].short.toLowerCase() : 'veículos'}.
                </p>
                <p className="mt-2 text-xs text-muted">Projeto demonstrativo: nenhum dado foi enviado.</p>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="mt-6 flex flex-1 flex-col gap-4">
                <p className="text-sm">Todos os campos são obrigatórios.</p>
                {[
                  ['nome', 'Seu nome', 'text', 'name'],
                  ['email', 'E-mail de trabalho', 'email', 'email'],
                  ['org', 'Empresa ou órgão', 'text', 'organization'],
                ].map(([id, label, type, ac]) => (
                  <div key={id}>
                    <label htmlFor={`frota-${id}`} className="text-sm text-muted">{label}</label>
                    <input
                      id={`frota-${id}`} name={id} type={type} autoComplete={ac} required
                      className="mt-1.5 w-full rounded-xl border border-edge bg-ink/60 px-4 py-3 text-mist outline-none transition-colors placeholder:text-muted/60 focus:border-volt"
                    />
                  </div>
                ))}
                <fieldset>
                  <legend className="text-sm text-muted">Tipo de organização</legend>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {['Empresa privada', 'Setor público'].map((t, i) => (
                      <OptionCard key={t} name="setor" align="center" defaultChecked={i === 0}>{t}</OptionCard>
                    ))}
                  </div>
                </fieldset>
                <Button type="submit" className="mt-2">
                  Enviar pedido de estudo
                </Button>
                <p className="text-xs text-muted">Projeto demonstrativo: nenhum dado é enviado.</p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
