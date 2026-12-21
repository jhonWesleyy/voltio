import { Component, lazy, Suspense, type ReactNode } from 'react'
import type { ChargerMode } from '../three/Charger'
import { hasWebGL } from '../lib/device'
import { ChargerIllustration } from './ChargerIllustration'

// O 3D (three + R3F + drei) fica num chunk separado, carregado sob demanda.
const LazyView = lazy(() => import('../three').then((m) => ({ default: m.ChargerView })))
const LazyVehicles = lazy(() => import('../three').then((m) => ({ default: m.VehicleView })))
const LazyFleet = lazy(() => import('../three').then((m) => ({ default: m.FleetView })))
const LazyScene = lazy(() => import('../three').then((m) => ({ default: m.Scene })))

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

/** Moldura de uma cena 3D: o canvas é invisível para leitores de tela, então a descrição fica aqui. */
function Stage3D({ label, className, fallback, children }: { label: string; className: string; fallback: ReactNode; children: ReactNode }) {
  return (
    <div role="img" aria-label={label} className={className}>
      {webglAvailable ? (
        <Boundary fallback={fallback}>
          <Suspense fallback={fallback}>{children}</Suspense>
        </Boundary>
      ) : (
        fallback
      )}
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
    <Stage3D label={label} className={className} fallback={fallback}>
      <LazyView mode={mode} className="h-full w-full" />
    </Stage3D>
  )
}

export function Vehicles3D({ label, className = '', fallback }: StageProps & { fallback: ReactNode }) {
  return (
    <Stage3D label={label} className={className} fallback={fallback}>
      <LazyVehicles className="h-full w-full" />
    </Stage3D>
  )
}

export function Fleet3D({ label, className = '', fallback }: StageProps & { fallback: ReactNode }) {
  return (
    <Stage3D label={label} className={className} fallback={fallback}>
      <LazyFleet className="h-full w-full" />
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
