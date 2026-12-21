import { useId } from 'react'

/** Slider com rótulo à esquerda e valor formatado à direita. */
export function RangeField({
  label, value, min, max, step, onChange, format,
}: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string }) {
  const id = useId()
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm text-muted">{label}</label>
        <output htmlFor={id} aria-live="off" className="font-display text-lg font-semibold tabular-nums">{format(value)}</output>
      </div>
      <input id={id} type="range" aria-valuetext={format(value)} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full pointer-coarse:h-11" />
    </div>
  )
}
