import { RevealTitle } from '../components/RevealTitle'
import { AddToCartButton } from '../components/AddToCartButton'
import { ButtonLink } from '../components/Button'
import { Logo } from '../components/Logo'
import { brl } from '../lib/format'
import { getColor, getFinish, getPower, useConfigurator } from '../store/configurator'

export function Cta() {
  const { color, finish, power } = useConfigurator()
  const p = getPower(power)
  const variant = `${p.name}, ${getColor(color).name.toLowerCase()}, ${getFinish(finish).name.toLowerCase()}`
  return (
    <>
      <section className="relative overflow-hidden bg-ink py-24 md:py-32" aria-labelledby="cta-title">
        <div className="relative mx-auto max-w-4xl px-5 text-center md:px-8">
          <RevealTitle id="cta-title" className="font-display text-[clamp(2.4rem,6vw,4.8rem)] font-bold leading-[1] tracking-tight">
            Sua garagem já pode ser um posto.
          </RevealTitle>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
            Leve o Voltio Home {variant} por {brl(p.price)} e acorde todo dia com a bateria cheia.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <AddToCartButton item={{ id: `home-${power}-${color}-${finish}`, name: 'Voltio Home', variant, price: p.price }} />
            <ButtonLink href="#configurar" variant="secondary">
              Mudar a configuração
            </ButtonLink>
          </div>
        </div>
      </section>
      <footer className="border-t border-line bg-ink">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-10 text-sm text-muted md:flex-row md:items-center md:justify-between md:px-8">
          <Logo className="text-mist" />
          <p>Voltio é uma marca fictícia criada para um projeto de portfólio.</p>
        </div>
      </footer>
    </>
  )
}
