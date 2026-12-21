import { useRef, useState } from 'react'
import { Vehicles3D } from '../components/Product3D'
import { Chip } from '../components/Chip'
import { motion } from '../lib/motion'
import { scrollToTarget } from '../lib/smoothScroll'
import { gsap, ScrollTrigger, useGSAP, PIN_CONDITIONS } from '../lib/gsap'
import { getPower, useConfigurator } from '../store/configurator'

/** Exemplos genéricos (sem marca). Números típicos da categoria, arredondados. */
const VEHICLES = {
  car: { name: 'Sedã elétrico', battery: 60, range: 400, onboardKw: 11, where: 'no assoalho, entre os eixos' },
  moto: { name: 'Moto elétrica', battery: 10, range: 150, onboardKw: 6.6, where: 'no quadro, no lugar do tanque' },
} as const
type Kind = keyof typeof VEHICLES

const STEPS = [
  { kind: 'car', kicker: 'Carro elétrico', title: 'Por fora, um carro como outro qualquer.', body: 'Sem escapamento, sem tanque, sem câmbio. A diferença está embaixo do piso.' },
  { kind: 'car', kicker: 'Raio-x', title: 'A bateria é o chão do carro.', body: 'Centenas de células num pack plano entre os eixos. Centro de gravidade baixo e mais espaço na cabine.' },
  { kind: 'moto', kicker: 'Moto elétrica', title: 'Na moto, a bateria ocupa o lugar do tanque.', body: 'Um motor no cubo da roda traseira, sem corrente nem embreagem. Silenciosa e com torque desde zero.' },
  { kind: 'moto', kicker: 'Raio-x', title: 'Menor, e carrega em pouco tempo.', body: 'Com menos kWh para encher, uma moto vai de vazia a cheia em menos tempo que um filme.' },
] as const

const fmtHours = (h: number) => {
  const total = Math.round(h * 60)
  const hh = Math.floor(total / 60)
  const mm = total % 60
  return hh ? `${hh}h${mm ? String(mm).padStart(2, '0') : ''}` : `${mm} min`
}

/** Ilustração estática para quando o WebGL não está disponível. */
function VehicleIllustration({ kind }: { kind: Kind }) {
  return kind === 'car' ? (
    <svg viewBox="0 0 400 200" className="h-full w-full" role="img" aria-label="Carro elétrico com a bateria no assoalho">
      <path d="M40 130h320v-30c0-10-10-15-25-18l-50-10-40-32H130L90 80c-30 4-50 10-50 25z" fill="#d9e2dd" opacity=".18" stroke="#3df5a0" />
      <rect x="110" y="118" width="180" height="14" rx="3" fill="#3df5a0" />
      <circle cx="110" cy="140" r="22" fill="#0d0f0e" stroke="#59645f" />
      <circle cx="300" cy="140" r="22" fill="#0d0f0e" stroke="#59645f" />
    </svg>
  ) : (
    <svg viewBox="0 0 400 200" className="h-full w-full" role="img" aria-label="Moto elétrica com a bateria no quadro">
      <path d="M140 120l20-50h80l30 20-20 30z" fill="#d9e2dd" opacity=".18" stroke="#3df5a0" />
      <rect x="175" y="85" width="55" height="30" rx="3" fill="#3df5a0" />
      <circle cx="120" cy="140" r="34" fill="none" stroke="#59645f" strokeWidth="10" />
      <circle cx="290" cy="140" r="34" fill="none" stroke="#59645f" strokeWidth="10" />
    </svg>
  )
}

export function Vehicles() {
  const root = useRef<HTMLElement>(null)
  const st = useRef<ScrollTrigger | null>(null)
  const [kind, setKind] = useState<Kind>('car')
  const [step, setStep] = useState(0)
  const [pinned, setPinned] = useState(false)
  const power = getPower(useConfigurator((s) => s.power))
  const v = VEHICLES[kind]
  // o carro só aceita a potência do seu carregador de bordo
  const kw = Math.min(power.kw, v.onboardKw)
  const limited = kw < power.kw

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      const chargeEl = root.current!.querySelector<HTMLElement>('[data-charge]')!
      const barEl = root.current!.querySelector<HTMLElement>('[data-charge-bar]')!
      const showCharge = (c: number) => {
        chargeEl.textContent = `${Math.round(c * 100)}%`
        barEl.style.transform = `scaleX(${c})`
      }
      const v = motion.vehicles
      const clamp = gsap.utils.clamp(0, 1)

      mm.add(PIN_CONDITIONS, (ctx) => {
        // sem pin: os dois veículos já aparecem em raio-x e carregados, e os textos ficam em fluxo
        if (!ctx.conditions?.pin) {
          v.car.xray = v.car.charge = v.moto.xray = v.moto.charge = 1
          showCharge(1)
          return () => {
            v.car.xray = v.car.charge = v.moto.xray = v.moto.charge = 0
            showCharge(0)
          }
        }
        root.current?.classList.add('is-pinned')
        setPinned(true)
        st.current = ScrollTrigger.create({
          trigger: root.current,
          pin: true,
          start: 'top top',
          end: () => `+=${window.innerHeight * 4}`,
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = self.progress
            // 0–0.5 carro, 0.5–0.6 troca, 0.6–1 moto
            const qc = p / 0.5
            v.car.xray = clamp((qc - 0.2) / 0.25)
            v.car.charge = clamp((qc - 0.45) / 0.5)
            v.mix = clamp((p - 0.5) / 0.1)
            const qm = (p - 0.6) / 0.4
            v.moto.xray = clamp(qm / 0.3)
            v.moto.charge = clamp((qm - 0.3) / 0.6)
            const isMoto = p >= 0.55
            setKind(isMoto ? 'moto' : 'car')
            setStep(p < 0.2 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3)
            showCharge(isMoto ? v.moto.charge : v.car.charge)
          },
        })
        return () => {
          root.current?.classList.remove('is-pinned')
          setPinned(false)
          st.current = null
        }
      })
    },
    { scope: root },
  )

  const pick = (k: Kind) => {
    if (st.current) {
      const s = st.current
      scrollToTarget(s.start + (s.end - s.start) * (k === 'car' ? 0.45 : 0.97))
      return
    }
    motion.vehicles.mix = k === 'car' ? 0 : 1
    setKind(k)
    setStep(k === 'car' ? 1 : 3)
  }

  return (
    <section ref={root} id="veiculos" className="group relative overflow-hidden bg-ink" aria-labelledby="veiculos-title">
      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-20 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)] md:px-8 group-[.is-pinned]:h-svh group-[.is-pinned]:grid-rows-[40%_1fr] group-[.is-pinned]:py-0 group-[.is-pinned]:pt-16 md:group-[.is-pinned]:grid-rows-1">
        <div className="relative order-1 h-[320px] group-[.is-pinned]:h-auto md:order-2 md:h-[560px]">
          <Vehicles3D label={`${v.name} em 3D, com a bateria ${v.where}`} className="absolute inset-0 h-full w-full" fallback={<VehicleIllustration kind={kind} />} />
        </div>

        <div className="order-2 flex flex-col justify-center md:order-1">
          <div className="mb-4 flex gap-2" role="group" aria-label="Escolher veículo">
            {(['car', 'moto'] as const).map((k) => (
              <Chip key={k} pressed={kind === k} onClick={() => pick(k)}>{k === 'car' ? 'Carro' : 'Moto'}</Chip>
            ))}
          </div>

          <h2 id="veiculos-title" className="sr-only">Veículos elétricos por dentro</h2>
          <div className="relative space-y-6 pb-4 group-[.is-pinned]:min-h-[170px] group-[.is-pinned]:space-y-0 group-[.is-pinned]:pb-0 md:group-[.is-pinned]:min-h-[210px]">
            {STEPS.map((s, i) => (
              <article
                key={s.title}
                hidden={!pinned && s.kind !== kind}
                className={
                  pinned
                    ? `absolute inset-x-0 top-0 transition-all duration-500 ${
                        i === step ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
                      }`
                    : undefined
                }
              >
                <p className="font-display text-sm font-semibold text-volt">{s.kicker}</p>
                <h3 className="mt-2 font-display text-2xl font-bold leading-tight md:text-4xl">{s.title}</h3>
                <p className="mt-3 max-w-md text-sm text-muted md:text-base">{s.body}</p>
              </article>
            ))}
          </div>

          {/* painel da bateria */}
          <div className="mt-2 glass rounded-panel-sm p-4 md:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="font-semibold">{v.name}</p>
              <p className="text-xs text-muted">bateria {v.where}</p>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="relative h-7 flex-1 rounded-md border border-line p-0.5" aria-hidden="true">
                <div data-charge-bar className="h-full origin-left rounded-[4px] bg-volt" style={{ transform: 'scaleX(0)' }} />
                <span className="absolute -right-1.5 top-1/2 h-3 w-1 -translate-y-1/2 rounded-r bg-line" />
              </div>
              <span data-charge className="w-14 text-right font-display text-xl font-bold tabular-nums">0%</span>
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="text-muted">Bateria</dt>
                <dd className="font-display text-lg font-semibold">{v.battery} kWh</dd>
              </div>
              <div>
                <dt className="text-muted">Autonomia</dt>
                <dd className="font-display text-lg font-semibold">~{v.range} km</dd>
              </div>
              <div>
                <dt className="text-muted">0 a 100%*</dt>
                <dd className="font-display text-lg font-semibold">{fmtHours(v.battery / kw)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">
              *No Voltio Home {power.name} que você configurou
              {limited ? `, limitado a ${String(v.onboardKw).replace('.', ',')} kW pelo carregador de bordo do veículo` : ''}. Valores típicos, ilustrativos.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
