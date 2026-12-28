import { useRef } from 'react'
import { RevealTitle } from '../components/RevealTitle'
import { gsap, useGSAP, MOTION_OK } from '../lib/gsap'

/** Cada solução ocupa uma faixa de potência. A barra mostra essa faixa numa escala de 0 a 350 kW. */
const MAX_KW = 350
const SOLUTIONS = [
  {
    title: 'Residencial',
    range: '7,4 a 22 kW',
    from: 7.4,
    to: 22,
    current: 'AC',
    body: 'Wallbox na sua garagem, com instalação certificada e controle pelo aplicativo. Enche a bateria durante a noite.',
  },
  {
    title: 'Condomínios e empresas',
    range: '11 a 22 kW por vaga',
    from: 11,
    to: 22,
    current: 'AC',
    body: 'Várias vagas dividindo a mesma entrada de energia, com cobrança por uso e relatórios de consumo por morador ou por carro da frota.',
  },
  {
    title: 'Rodovias e rede pública',
    range: '50 a 350 kW',
    from: 50,
    to: 350,
    current: 'DC',
    body: 'Carregadores rápidos em corrente contínua nos principais corredores do país. Uma parada para o café devolve centenas de quilômetros.',
  },
  {
    title: 'Frotas pesadas',
    range: '60 a 350 kW',
    from: 60,
    to: 350,
    current: 'DC',
    body: 'Garagens de vans, ônibus e caminhões, de empresas privadas e do setor público. Recarga noturna com gestão de demanda e painel por veículo.',
  },
]

const STEPS = [
  ['1', 'Avaliação', 'Analisamos o local, a rede elétrica e o perfil de uso.'],
  ['2', 'Instalação', 'Equipe técnica certificada instala e testa tudo em um dia.'],
  ['3', 'Operação', 'Monitoramento contínuo, manutenção e cobrança pelo aplicativo.'],
]

export function Solutions() {
  const root = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        // as faixas de potência crescem a partir do zero da escala, uma única vez
        gsap.from('[data-range]', {
          scaleX: 0,
          duration: 1.1,
          ease: 'power3.out',
          stagger: 0.15,
          scrollTrigger: { trigger: '[data-ladder]', start: 'top 75%', once: true },
        })
      })
    },
    { scope: root },
  )

  return (
    <section ref={root} id="solucoes" className="bg-paper py-20 text-ink md:py-28" aria-labelledby="solucoes-title">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <RevealTitle id="solucoes-title" className="max-w-3xl font-display text-3xl font-bold leading-tight md:text-5xl">
          Da garagem de casa à rede pública na rodovia.
        </RevealTitle>
        <p className="mt-4 max-w-xl text-paper-muted md:text-lg">
          A mesma tecnologia em quatro escalas. O que muda é quanta potência cada lugar pede.
        </p>

        <div data-ladder className="mt-14">
          <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-10 pb-3 text-sm text-paper-muted md:grid">
            <span />
            <span className="flex justify-between tabular-nums" aria-hidden="true">
              <span>0 kW</span>
              <span>350 kW</span>
            </span>
          </div>
          <ul className="border-t-2 border-ink">
            {SOLUTIONS.map((s) => (
              <li key={s.title} className="grid gap-4 border-b border-paper-line py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:gap-10">
                <div>
                  <h3 className="font-display text-2xl font-bold">{s.title}</h3>
                  <p className="mt-2 max-w-[46ch] text-paper-muted">{s.body}</p>
                </div>
                <div className="flex flex-col justify-center gap-3">
                  <p className="font-display text-3xl font-bold tabular-nums md:text-4xl">
                    {s.range} <span className="text-lg font-semibold text-paper-muted">{s.current}</span>
                  </p>
                  <div className="relative h-2.5 rounded-full bg-paper-line" aria-hidden="true">
                    <div
                      data-range
                      className="absolute inset-y-0 origin-left rounded-full bg-ink"
                      style={{ left: `${(s.from / MAX_KW) * 100}%`, width: `${((s.to - s.from) / MAX_KW) * 100}%`, minWidth: '6px' }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <h3 className="mt-24 font-display text-2xl font-bold md:text-3xl">Do pedido à primeira recarga</h3>
        <ol className="mt-10 grid gap-8 md:grid-cols-3">
          {STEPS.map(([n, t, b]) => (
            <li key={n} className="grid grid-cols-[auto_1fr] gap-x-4 border-t-2 border-ink pt-5">
              <span className="font-display text-5xl font-bold leading-none text-volt-dim tabular-nums">{n}</span>
              <div>
                <p className="font-display text-lg font-bold">{t}</p>
                <p className="mt-1 text-paper-muted">{b}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
