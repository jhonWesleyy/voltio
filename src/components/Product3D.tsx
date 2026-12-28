import { Component, lazy, Suspense, useRef, type PointerEvent, type ReactNode } from 'react'
import type { ChargerMode } from '../three/Charger'
import { hasWebGL } from '../lib/device'
import { drag, type DragKey } from '../lib/drag'
import { useNearScene } from '../lib/nearScene'
import { ChargerIllustration } from './ChargerIllustration'

// O 3D (three + R3F + drei) fica num chunk separado, carregado sob demanda.
type Scenes = typeof import('../three')
const load3D = (): Promise<Scenes> => import('../three')
const LazyScene = lazy(() => load3D().then((m) => ({ default: m.Scene })))

export const webglAvailable = typeof window !== 'undefined' && hasWebGL()

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** Gestos de giro: arrastar na horizontal roda o modelo, com inércia ao soltar. */
function useDrag(key: DragKey) {
  const last = useRef({ x: 0, t: 0 })
  const release = () => {
    const s = drag[key]
    if (!s.held) return
    s.held = false
    s.rest = 0
    // parou antes de soltar: sem inércia
    if (performance.now() - last.current.t > 90) s.velocity = 0
  }
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      last.current = { x: e.clientX, t: performance.now() }
      Object.assign(drag[key], { held: true, velocity: 0 })
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = drag[key]
      if (!s.held) return
      const now = performance.now()
      // a largura da cena equivale a meia volta e um pouco
      const turn = ((e.clientX - last.current.x) / e.currentTarget.clientWidth) * Math.PI * 1.3
      const dt = Math.max(0.008, (now - last.current.t) / 1000)
      s.yaw += turn
      s.velocity = Math.max(-9, Math.min(9, s.velocity * 0.6 + (turn / dt) * 0.4))
      last.current = { x: e.clientX, t: now }
    },
    onPointerUp: release,
    // na vertical o navegador assume o gesto para rolar a página
    onPointerCancel: release,
    onLostPointerCapture: release,
  }
}

/**
 * Moldura de uma cena 3D: o canvas é invisível para leitores de tela, então a descrição fica aqui.
 * A cena só é montada quando chega perto da tela; até lá, fica a ilustração.
 */
function Stage3D({ label, className, fallback, dragKey, children }: { label: string; className: string; fallback: ReactNode; dragKey: DragKey; children: (scenes: Scenes) => ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const gestures = useDrag(dragKey)
  const scenes = useNearScene(root, load3D, webglAvailable)
  return (
    <div ref={root} role="img" aria-label={label} className={webglAvailable ? `draggable ${className}` : className} {...(webglAvailable ? gestures : undefined)}>
      {scenes ? <Boundary fallback={fallback}>{children(scenes)}</Boundary> : fallback}
    </div>
  )
}

type StageProps = { label: string; className?: string }

export function Product3D({ mode, label, className = '' }: StageProps & { mode: ChargerMode }) {
  const fallback = (
    <div className="grid h-full w-full place-items-center">
      <ChargerIllustration className="h-4/5 max-h-[420px] w-auto" />
    </div>
  )
  return (
    <Stage3D dragKey={mode} label={label} className={className} fallback={fallback}>
      {({ ChargerView }) => <ChargerView mode={mode} className="h-full w-full" />}
    </Stage3D>
  )
}

export function Vehicles3D({ label, className = '', fallback }: StageProps & { fallback: ReactNode }) {
  return (
    <Stage3D dragKey="vehicles" label={label} className={className} fallback={fallback}>
      {({ VehicleView }) => <VehicleView className="h-full w-full" />}
    </Stage3D>
  )
}

export function Fleet3D({ label, className = '', fallback }: StageProps & { fallback: ReactNode }) {
  return (
    <Stage3D dragKey="fleet" label={label} className={className} fallback={fallback}>
      {({ FleetView }) => <FleetView className="h-full w-full" />}
    </Stage3D>
  )
}

export function Scene3D() {
  if (!webglAvailable) return null
  return (
    <Boundary fallback={null}>
      <Suspense fallback={null}>
        <LazyScene />
      </Suspense>
    </Boundary>
  )
}
