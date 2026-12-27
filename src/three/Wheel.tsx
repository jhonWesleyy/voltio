import * as THREE from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { ALLOY, ALLOY_DARK, DISC, RUBBER } from './materials'
import { box, merge, type P2, type P3, plate, soften } from './geometry'

export type WheelStyle = 'sport' | 'heavy' | 'moto'
type WheelParts = { tire: THREE.BufferGeometry; bright: THREE.BufferGeometry; dark: THREE.BufferGeometry; disc: THREE.BufferGeometry }

/** Revolução em torno do eixo da roda (z), com a face externa em +z. */
function turned(points: P2[], seg = 56) {
  const g = new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), seg)
  // quinas acima de 35 graus ficam vivas; o resto continua liso
  return toCreasedNormals(g.rotateX(Math.PI / 2), 0.6)
}

/** Pneu: flanco abaulado, ombro e sulcos na banda de rodagem. */
function tire(r: number, w: number, ri: number, round: boolean) {
  const h = w / 2
  const side = r - ri
  const p: P2[] = [[ri, -h * 0.78], [ri + side * 0.12, -h * 0.9], [ri + side * 0.5, -h], [r - side * 0.2, -h * 0.95], [r * 0.985, -h * 0.8]]
  if (round) {
    for (let i = -5; i <= 5; i++) p.push([r - (i / 5) ** 2 * side * 0.22, (i / 5) * h * 0.72])
  } else {
    const groove = Math.min(0.012, r * 0.025)
    for (const c of [-0.42, 0, 0.42]) {
      const g = 0.045
      p.push([r, (c - g) * w * 0.8 - 1e-4], [r - groove, (c - g) * w * 0.8], [r - groove, (c + g) * w * 0.8], [r, (c + g) * w * 0.8 + 1e-4])
    }
  }
  p.push([r * 0.985, h * 0.8], [r - side * 0.2, h * 0.95], [ri + side * 0.5, h], [ri + side * 0.12, h * 0.9], [ri, h * 0.78])
  return turned(p, 72)
}

function buildWheel(r: number, w: number, style: WheelStyle): WheelParts {
  const ri = r * (style === 'sport' ? 0.74 : style === 'moto' ? 0.7 : 0.62)
  const face = w * 0.39
  const bright: THREE.BufferGeometry[] = []
  const dark: THREE.BufferGeometry[] = []
  const disc: THREE.BufferGeometry[] = []
  const lip = (s: number): P2[] => [
    [ri * 0.9, s * (face - w * 0.16)], [ri * 0.945, s * (face - w * 0.03)], [ri * 0.96, s * face],
    [ri * 1.0, s * (face + w * 0.012)], [ri * 1.015, s * (face - w * 0.02)],
  ]
  const barrel = turned([[ri * 0.95, -face], [ri * 0.9, -face * 0.6], [ri * 0.89, face * 0.7], [ri * 0.95, face]])

  if (style === 'heavy') {
    // roda de aço: disco repuxado, janelas de ventilação e porcas
    bright.push(turned(lip(1)))
    bright.push(turned([[ri * 0.93, face - w * 0.14], [ri * 0.7, face - w * 0.26], [ri * 0.5, face - w * 0.2], [ri * 0.42, face - w * 0.04], [ri * 0.3, face], [0.001, face]]))
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      const nut = new THREE.CylinderGeometry(ri * 0.045, ri * 0.045, w * 0.09, 6)
      nut.rotateX(Math.PI / 2).translate(Math.cos(a) * ri * 0.4, Math.sin(a) * ri * 0.4, face - w * 0.02)
      dark.push(nut)
      const hole = new THREE.CylinderGeometry(ri * 0.075, ri * 0.075, 0.012, 16)
      hole.rotateX(Math.PI / 2 - 0.42).rotateZ(-Math.PI / 2).rotateZ(a).translate(Math.cos(a) * ri * 0.8, Math.sin(a) * ri * 0.8, face - w * 0.195)
      dark.push(hole)
    }
    dark.push(barrel)
    disc.push(turned([[ri * 0.24, face], [ri * 0.23, face + w * 0.06], [ri * 0.17, face + w * 0.09], [0.001, face + w * 0.095]], 32))
  } else {
    const sides = style === 'moto' ? [1, -1] : [1]
    sides.forEach((s) => {
      const l = turned(lip(1))
      if (s < 0) l.rotateY(Math.PI)
      bright.push(l)
    })
    dark.push(barrel)
    // raios duplos com perfil afilado; a curvatura para dentro vem depois
    const count = 5
    const spokes: THREE.BufferGeometry[] = []
    for (let i = 0; i < count; i++)
      for (const s of [-1, 1]) {
        const hub = ri * 0.07
        const rim = ri * (style === 'moto' ? 0.13 : 0.17)
        const tip = ri * (style === 'moto' ? 0.9 : 0.95)
        const t0 = ri * (style === 'moto' ? 0.05 : 0.06)
        const t1 = ri * (style === 'moto' ? 0.03 : 0.042)
        const g = plate(
          [[ri * 0.16, s * hub - t0], [tip, s * rim - t1], [tip, s * rim + t1], [ri * 0.16, s * hub + t0]],
          style === 'moto' ? w * 0.16 : w * 0.1, ri * 0.016,
        )
        spokes.push(g.rotateZ((i / count) * Math.PI * 2))
      }
    const sp = merge(spokes)
    if (style === 'sport') {
      const p = sp.attributes.position
      for (let i = 0; i < p.count; i++) {
        const k = Math.hypot(p.getX(i), p.getY(i)) / ri
        p.setZ(i, p.getZ(i) + face - w * 0.07 - w * 0.16 * (1 - k * k))
      }
      sp.computeVertexNormals()
    }
    bright.push(sp)
    const hubZ = style === 'sport' ? face - w * 0.19 : 0
    bright.push(turned([[ri * 0.25, hubZ - w * 0.12], [ri * 0.25, hubZ + w * 0.03], [ri * 0.21, hubZ + w * 0.06], [0.001, hubZ + w * 0.06]], 40))
    if (style === 'sport') {
      for (let i = 0; i < 5; i++) {
        const a = ((i + 0.5) / 5) * Math.PI * 2
        // aletas aerodinâmicas escuras entre os raios
        const blade = plate(
          soften([[ri * 0.42, -ri * 0.1], [ri * 0.93, -ri * 0.3], [ri * 0.96, 0], [ri * 0.93, ri * 0.3], [ri * 0.42, ri * 0.1]], ri * 0.05),
          w * 0.02, ri * 0.012, [soften([[ri * 0.6, -ri * 0.06], [ri * 0.84, -ri * 0.13], [ri * 0.84, ri * 0.13], [ri * 0.6, ri * 0.06]], ri * 0.04)],
        )
        dark.push(blade.translate(0, 0, face - w * 0.14).rotateZ(a))
        const nut = new THREE.CylinderGeometry(ri * 0.03, ri * 0.03, 0.012, 6)
        dark.push(nut.rotateX(Math.PI / 2).translate(Math.cos(a) * ri * 0.155, Math.sin(a) * ri * 0.155, hubZ + w * 0.065))
      }
    }
    // freio: disco ventilado e pinça
    sides.forEach((s) => {
      const z = style === 'moto' ? s * w * 0.62 : face - w * 0.42
      const ro = ri * (style === 'moto' ? 0.68 : 0.82)
      const rin = ri * (style === 'moto' ? 0.5 : 0.3)
      const t = w * (style === 'moto' ? 0.018 : 0.04)
      disc.push(turned([[rin, z - t], [ro, z - t], [ro, z + t], [rin, z + t], [rin, z - t]]))
      if (style === 'moto') dark.push(turned([[0.001, z - t], [rin, z - t], [rin, z + t], [0.001, z + t]].map(([a, b]) => [a * 0.5, b] as P2)))
      const cal = box([ro * 0.3, ro * 0.62, w * 0.2], [ro * 0.86, 0, z])
      dark.push(cal.rotateZ(style === 'moto' ? 2.5 : 0.35))
    })
  }
  return { tire: tire(r, w, ri, style === 'moto'), bright: merge(bright), dark: merge(dark), disc: merge(disc) }
}

const cache = new Map<string, WheelParts>()
/** Rodas iguais dividem a mesma geometria. */
const wheelParts = (r: number, w: number, style: WheelStyle) => {
  const key = `${r}/${w}/${style}`
  if (!cache.has(key)) cache.set(key, buildWheel(r, w, style))
  return cache.get(key)!
}

/** Roda completa em quatro chamadas de desenho. A face externa aponta para fora do veículo. */
export function Wheel({ r, w, position, style = 'sport' }: { r: number; w: number; position: P3; style?: WheelStyle }) {
  const g = wheelParts(r, w, style)
  return (
    <group position={position} rotation={[0, position[2] >= 0 ? 0 : Math.PI, 0]}>
      <mesh geometry={g.tire} material={RUBBER} />
      <mesh geometry={g.bright} material={ALLOY} />
      <mesh geometry={g.dark} material={ALLOY_DARK} />
      <mesh geometry={g.disc} material={DISC} />
    </group>
  )
}
