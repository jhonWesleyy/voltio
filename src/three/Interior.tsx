import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { box, merge, type P3, plate, soften, tube } from './geometry'
import { CABIN, type XrayState } from './materials'

/** Banco com assento, encosto e apoio de cabeça, virado para +x. */
export function seat(x: number, y: number, z: number, w = 0.46, s = 1) {
  const cushion = plate(soften([[-0.24, 0], [0.26, 0.02], [0.28, 0.13], [-0.24, 0.11]], 0.05), w - 0.06, 0.03)
  const back = plate(soften([[-0.24, 0.06], [-0.1, 0.06], [-0.24, 0.68], [-0.35, 0.68]], 0.05), w - 0.1, 0.03)
  const head = plate(soften([[-0.36, 0.73], [-0.27, 0.73], [-0.3, 0.9], [-0.38, 0.9]], 0.03), w * 0.45, 0.025)
  return [cushion, back, head].map((g) => g.scale(s, s, 1).translate(x, y, z))
}

export function steering(x: number, y: number, z: number, r: number, tilt: number) {
  return [
    new THREE.TorusGeometry(r, r * 0.09, 10, 36).rotateY(Math.PI / 2).rotateZ(tilt).translate(x, y, z),
    box([0.03, r * 0.35, r * 1.8], [x, y, z], [0, 0, tilt]),
  ]
}

/** Painel do motorista, com uma tela larga. */
export function dashboard(x: number, y: number, w: number) {
  return [
    plate(soften([[-0.12, -0.1], [0.2, -0.14], [0.24, 0.06], [-0.06, 0.05]], 0.05), w, 0.02).translate(x, y, 0),
    box([0.02, 0.17, 0.42], [x - 0.12, y + 0.12, 0], [0, 0, -0.12]),
  ]
}

export function rail(points: P3[], r = 0.018) {
  return tube(points, r, 24)
}

/** Aparece junto com o raio-x; com a carroceria fechada, nem é desenhado. */
export function Interior({ build, state }: { build: () => THREE.BufferGeometry[]; state: XrayState }) {
  const ref = useRef<THREE.Mesh>(null)
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- a forma é fixa por veículo
  const geo = useMemo(() => merge(build()), [])
  useFrame(() => {
    if (ref.current) ref.current.visible = state.xray > 0.25
  })
  return <mesh ref={ref} geometry={geo} material={CABIN} renderOrder={-1} visible={false} />
}
