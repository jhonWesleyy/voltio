import { Counter } from '../components/Counter'
import { RevealTitle } from '../components/RevealTitle'

const SPECS = [
  { to: 22, suffix: ' kW', label: 'Potência máxima em corrente alternada' },
  { to: 120, suffix: ' km', label: 'De autonomia por hora de recarga, a 22 kW' },
  { to: 5, suffix: ' m', label: 'De cabo com conector Tipo\u00a02' },
  { to: 3, suffix: ' anos', label: 'De garantia, com atualizações pelo app' },
]

const DETAILS = [
  ['Proteção', 'IP65 contra chuva e poeira, IK10 contra impacto'],
  ['Segurança elétrica', 'Detecção de fuga DC 6 mA integrada'],
  ['Conectividade', 'Wi-Fi, Bluetooth e Ethernet'],
  ['Acesso', 'RFID e liberação pelo app'],
  ['Gestão de carga', 'Reduz a potência quando a casa está consumindo muito'],
  ['Medição', 'kWh por sessão, exportável para planilha'],
]

export function Specs() {
  return (
    <section id="specs" className="horizon bg-ink py-20 md:py-28" aria-labelledby="specs-title">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <RevealTitle id="specs-title" className="max-w-2xl font-display text-3xl font-bold leading-tight md:text-5xl">
          O Voltio Home em números.
        </RevealTitle>

        <dl className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-white/5 bg-white/5 md:grid-cols-4">
          {SPECS.map((s) => (
            <div key={s.label} className="flex flex-col-reverse bg-deep p-6 md:p-8">
              <dt className="mt-2 max-w-[22ch] text-sm text-muted">{s.label}</dt>
              <dd className="font-display text-4xl font-semibold tracking-tight md:text-6xl">
                <Counter to={s.to} suffix={s.suffix} />
              </dd>
            </div>
          ))}
        </dl>

        <dl className="mt-10 grid gap-x-10 md:grid-cols-2">
          {DETAILS.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1 border-b border-line py-4 sm:flex-row sm:justify-between sm:gap-6">
              <dt className="text-muted">{k}</dt>
              <dd className="sm:text-right">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
