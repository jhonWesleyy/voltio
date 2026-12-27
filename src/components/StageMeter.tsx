/**
 * Medidor compacto sobre o 3D fixo do celular: nome do veículo e carga.
 * A seção escreve em data-charge e data-charge-bar a cada passo do scroll.
 */
export function StageMeter({ name }: { name: string }) {
  return (
    <div className="stage-meter pointer-events-none absolute inset-x-5 bottom-1 items-center gap-3 text-sm md:inset-x-0">
      <span className="font-semibold">{name}</span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <span data-charge-bar className="block h-full origin-left rounded-full bg-volt" style={{ transform: 'scaleX(0)' }} />
      </span>
      <span data-charge className="w-11 text-right font-display font-bold tabular-nums">0%</span>
    </div>
  )
}
