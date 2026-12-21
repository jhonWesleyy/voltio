import { useEffect, useState } from 'react'
import { usePlayback } from '../store/playback'
import { getPower, useConfigurator } from '../store/configurator'

const BATTERY_KWH = 60
const KM_PER_KWH = 6.25 // ~16 kWh/100 km

/**
 * Tela de uma sessão de recarga no app Voltio OS. Usa a potência escolhida no
 * configurador e avança devagar, como uma sessão real vista de relance.
 */
export function SessionCard({ className = '' }: { className?: string }) {
  const power = getPower(useConfigurator((s) => s.power))
  const paused = usePlayback((s) => s.paused)
  const [soc, setSoc] = useState(64)

  useEffect(() => {
    if (paused) return
    const id = window.setInterval(() => setSoc((v) => (v >= 80 ? 64 : v + 1)), 1600)
    return () => window.clearInterval(id)
  }, [paused])

  const toEighty = ((80 - soc) / 100) * BATTERY_KWH
  const minutes = Math.round((toEighty / power.kw) * 60)
  const added = Math.round(((soc - 20) / 100) * BATTERY_KWH * KM_PER_KWH)
  const R = 34
  const C = 2 * Math.PI * R

  return (
    <div className={`glass w-[min(100%,280px)] rounded-panel-sm p-5 ${className}`}>
      <div className="flex items-center justify-between text-xs text-muted">
        <span>Voltio OS</span>
        <span className="flex items-center gap-1.5 text-volt">
          <span className={`h-1.5 w-1.5 rounded-full bg-volt ${paused ? '' : 'motion-safe:animate-pulse'}`} />
          Carregando
        </span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90" aria-hidden="true">
          <circle cx="40" cy="40" r={R} fill="none" stroke="rgb(255 255 255 / .08)" strokeWidth="6" />
          <circle
            cx="40" cy="40" r={R} fill="none" stroke="#3df5a0" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - soc / 100)}
            className="transition-[stroke-dashoffset] duration-1000 ease-out"
          />
        </svg>
        <div>
          <p className="font-display text-4xl font-semibold tabular-nums tracking-tight">
            {soc}
            <span className="text-xl text-muted">%</span>
          </p>
          <p className="text-sm text-muted">{minutes > 0 ? `${minutes} min até 80%` : 'Pronto para sair'}</p>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-white/5 pt-4 text-xs text-muted">
        <div>
          <dt>Potência</dt>
          <dd className="mt-0.5 font-display text-base font-semibold text-mist tabular-nums">{power.name}</dd>
        </div>
        <div>
          <dt>Autonomia</dt>
          <dd className="mt-0.5 font-display text-base font-semibold text-mist tabular-nums">+{added} km</dd>
        </div>
        <div>
          <dt>Horário</dt>
          <dd className="mt-0.5 font-display text-base font-semibold text-mist">Noturno</dd>
        </div>
      </dl>
      <p className="sr-only" aria-live="off">Exemplo de sessão de recarga no aplicativo, com {soc}% de bateria.</p>
    </div>
  )
}
