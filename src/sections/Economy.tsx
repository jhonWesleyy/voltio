import { useState } from 'react'
import { RangeField } from '../components/RangeField'
import { RevealTitle } from '../components/RevealTitle'
import { SettledStatus } from '../components/SettledStatus'
import { brl } from '../lib/format'
import { getPower, useConfigurator } from '../store/configurator'

/** Premissas do cálculo. Ficam visíveis na página para a conta ser verificável. */
const KM_PER_LITER = 11 // carro compacto a gasolina, uso misto
const KWH_PER_100KM = 16 // elétrico compacto, já com perdas da recarga

const FACTS = [
  {
    title: 'Física',
    lead: 'De cada 10 partes de energia, o motor elétrico perde 2. O a gasolina perde até 7.',
    body: 'O sistema elétrico perde de 15% a 20% da energia. Um motor a gasolina perde de 64% a 75%, quase tudo em calor. Na frenagem, o motor elétrico ainda vira gerador e devolve energia à bateria.',
  },
  {
    title: 'Manutenção',
    lead: 'Cerca de 40% mais barata por quilômetro.',
    body: 'Sem troca de óleo, filtros de combustível, velas, correia dentada ou embreagem. Como a frenagem regenerativa faz boa parte do trabalho, as pastilhas de freio também duram mais.',
  },
  {
    title: 'Bateria',
    lead: 'Recarga lenta em casa é a que menos desgasta.',
    body: 'Carregar em corrente alternada, à noite, e manter a carga entre 20% e 80% no dia a dia preserva a bateria. A maioria das montadoras dá 8 anos de garantia para ela.',
  },
  {
    title: 'Carregador',
    lead: 'Sem peças que se desgastam no dia a dia.',
    body: 'O Voltio Home não tem ventoinha nem filtro. Recebe atualizações pelo app e avisa sozinho se algo na instalação sair do normal.',
  },
]

const decimal = (v: number, d = 2) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d })

export function Economy() {
  const [km, setKm] = useState(1200)
  const [fuel, setFuel] = useState(6.46)
  const [tariff, setTariff] = useState(0.95)
  const power = getPower(useConfigurator((s) => s.power))

  const gasMonth = (km / KM_PER_LITER) * fuel
  const evMonth = (km * KWH_PER_100KM / 100) * tariff
  const saving = gasMonth - evMonth
  const payback = saving > 0 ? power.price / saving : Infinity
  const max = Math.max(gasMonth, 1)
  const yearly = brl(Math.max(0, saving * 12))
  const paybackText = Number.isFinite(payback) ? `${Math.max(1, Math.ceil(payback))} ${Math.ceil(payback) > 1 ? 'meses' : 'mês'}` : 'Não se paga'

  return (
    <section id="economia" className="horizon relative bg-ink py-20 md:py-28" aria-labelledby="economia-title">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <RevealTitle className="max-w-3xl font-display text-3xl font-bold leading-tight text-mist md:text-5xl">
          A conta de quem troca a bomba pela tomada.
        </RevealTitle>
        <p className="mt-4 max-w-xl text-muted md:text-lg">
          Ajuste com os seus números. O cálculo usa o Voltio Home de {power.name} que você configurou.
        </p>

        <div className="mt-12 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          {/* calculadora */}
          <div className="glass rounded-panel p-6 md:p-8">
            <h3 id="economia-title" className="font-display text-xl font-semibold">Quanto você economiza</h3>
            <div className="mt-6 space-y-6">
              <RangeField label="Quanto você roda por mês" value={km} min={300} max={4000} step={100} onChange={setKm} format={(v) => `${v.toLocaleString('pt-BR')} km`} />
              <RangeField label="Preço da gasolina" value={fuel} min={4.5} max={9} step={0.01} onChange={setFuel} format={(v) => `R$ ${decimal(v)}/L`} />
              <RangeField label="Tarifa de energia" value={tariff} min={0.5} max={1.5} step={0.01} onChange={setTariff} format={(v) => `R$ ${decimal(v)}/kWh`} />
            </div>

            <div className="mt-8 space-y-3" aria-hidden="true">
              {[
                { who: 'Gasolina', v: gasMonth, cls: 'bg-heat' },
                { who: 'Elétrico', v: evMonth, cls: 'bg-volt' },
              ].map((b) => (
                <div key={b.who} className="grid grid-cols-[5.5rem_1fr_6.5rem] items-center gap-3 text-sm">
                  <span className="text-muted">{b.who}</span>
                  <span className="h-2.5 rounded-full bg-white/5">
                    <span className={`block h-full rounded-full ${b.cls} transition-[width] duration-500`} style={{ width: `${(b.v / max) * 100}%` }} />
                  </span>
                  <span className="text-right font-display font-semibold tabular-nums">{brl(b.v)}/mês</span>
                </div>
              ))}
            </div>

            <dl className="mt-8 grid gap-4 border-t sm:grid-cols-2 border-white/5 pt-6">
              <div>
                <dt className="text-sm text-muted">Economia por ano</dt>
                <dd className="mt-1 font-display text-4xl font-semibold tabular-nums text-volt md:text-5xl lg:text-4xl xl:text-5xl">{yearly}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted">O carregador se paga em</dt>
                <dd className="mt-1 font-display text-4xl font-semibold tabular-nums md:text-5xl lg:text-4xl xl:text-5xl">
                  {paybackText}
                </dd>
              </div>
            </dl>
            <SettledStatus text={`Economia por ano: ${yearly}. O carregador se paga em: ${paybackText}.`} />
            <p className="mt-5 text-xs leading-relaxed text-muted">
              Premissas: carro a gasolina fazendo {KM_PER_LITER} km/L e elétrico gastando {KWH_PER_100KM} kWh a cada 100 km.
              Gasolina inicial pela média da ANP de dezembro de 2026. A tarifa varia por distribuidora e bandeira. Não inclui o preço do carro nem a instalação.
            </p>
          </div>

          {/* fundamentos */}
          <ul className="grid gap-px overflow-hidden rounded-panel border border-white/5 bg-white/5 sm:grid-cols-2">
            {FACTS.map((f) => (
              <li key={f.title} className="bg-deep p-6">
                <h3 className="text-sm text-muted">{f.title}</h3>
                <p className="mt-2 font-display text-lg font-semibold leading-snug text-mist">{f.lead}</p>
                <p className="mt-3 text-sm leading-relaxed text-muted">{f.body}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-6 text-xs text-muted">
          Fontes: Departamento de Energia dos EUA (fueleconomy.gov, perdas de energia; estudo de 2021 sobre custo de manutenção programada) e ANP (levantamento semanal de preços).
        </p>
      </div>
    </section>
  )
}
