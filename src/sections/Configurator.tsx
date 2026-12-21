import { Product3D } from '../components/Product3D'
import { RevealTitle } from '../components/RevealTitle'
import { AddToCartButton } from '../components/AddToCartButton'
import { Chip } from '../components/Chip'
import { OptionCard } from '../components/OptionCard'
import { brl } from '../lib/format'
import {
  COLORS, FINISHES, FOCUS, POWERS, getColor, getFinish, getPower, useConfigurator,
} from '../store/configurator'

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-line pt-5">
      <legend className="mb-3 font-display text-base font-semibold">{legend}</legend>
      {children}
    </fieldset>
  )
}

export function Configurator() {
  const { color, finish, power, focus, setColor, setFinish, setPower, setFocus } = useConfigurator()
  const p = getPower(power)
  const variant = `${p.name}, ${getColor(color).name.toLowerCase()}, ${getFinish(finish).name.toLowerCase()}`

  return (
    <section id="configurar" className="relative bg-deep py-20 md:py-28" aria-labelledby="config-title">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <RevealTitle id="config-title" className="max-w-2xl font-display text-3xl font-bold leading-tight md:text-5xl">
          Monte o carregador da sua garagem.
        </RevealTitle>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="relative h-[380px] overflow-hidden rounded-panel border border-white/5 bg-[radial-gradient(ellipse_at_50%_30%,#1a2421,#070b0a_72%)] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] md:h-[560px]">
              <Product3D mode="config" label={`Voltio Home em 3D na cor ${getColor(color).name.toLowerCase()}, acabamento ${getFinish(finish).name.toLowerCase()}. Vista: ${FOCUS.find((f) => f.id === focus)!.name.toLowerCase()}`} className="absolute inset-0 h-full w-full" />
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="Aproximar câmera">
              {FOCUS.map((f) => (
                <Chip key={f.id} pressed={focus === f.id} onClick={() => setFocus(f.id)}>{f.name}</Chip>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <Group legend={`Cor: ${getColor(color).name}`}>
              <div className="flex gap-3">
                {COLORS.map((c) => (
                  <label key={c.id} className="cursor-pointer" title={c.name}>
                    <input type="radio" name="cor" checked={color === c.id} onChange={() => setColor(c.id)} className="peer sr-only" />
                    <span className="sr-only">{c.name}</span>
                    <span
                      className="block h-11 w-11 rounded-full border-2 border-transparent ring-1 ring-edge transition-transform peer-checked:scale-110 peer-checked:border-ink peer-checked:ring-2 peer-checked:ring-volt peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-volt"
                      style={{ background: c.hex }}
                    />
                  </label>
                ))}
              </div>
            </Group>

            <Group legend="Acabamento">
              <div className="grid grid-cols-3 gap-2">
                {FINISHES.map((f) => (
                  <OptionCard key={f.id} name="acabamento" align="center" checked={finish === f.id} onChange={() => setFinish(f.id)}>{f.name}</OptionCard>
                ))}
              </div>
            </Group>

            <Group legend="Potência">
              <div className="grid gap-2">
                {POWERS.map((o) => (
                  <OptionCard key={o.id} name="potencia" checked={power === o.id} onChange={() => setPower(o.id)}>
                    <span className="flex items-center justify-between gap-4">
                      <span>
                        <span className="block font-display text-lg font-semibold">{o.name}</span>
                        <span className="text-sm text-muted">{o.detail}</span>
                      </span>
                      <span className="text-right">
                        <span className="block font-semibold tabular-nums">{brl(o.price)}</span>
                        <span className="text-xs text-muted">~{o.kmPerHour} km por hora</span>
                      </span>
                    </span>
                  </OptionCard>
                ))}
              </div>
            </Group>

            <div className="flex flex-col gap-4 glass rounded-panel-sm p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-muted">Voltio Home</p>
                <p className="text-sm">{variant}</p>
                <p className="mt-1 font-display text-3xl font-bold tabular-nums">{brl(p.price)}</p>
              </div>
              <AddToCartButton item={{ id: `home-${power}-${color}-${finish}`, name: 'Voltio Home', variant, price: p.price }} />
            </div>
            <p className="text-xs text-muted">Instalação avaliada na visita técnica. Preços fictícios.</p>
          </div>
        </div>
      </div>
    </section>
  )
}
