import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { isCoarsePointer } from '../lib/device'
import { motion } from '../lib/motion'
import { ALLOY, ALLOY_DARK, COPPER, HV, TRIM, VOLT, type XrayState } from './materials'
import { box, merge, type P3, roundedRect } from './geometry'

const CELL_OFF = new THREE.Color('#2c3a35')
const TRAY = new THREE.MeshStandardMaterial({ color: '#98a19e', metalness: 0.95, roughness: 0.38 })
const CELL_CAN = new THREE.MeshStandardMaterial({ color: '#59645f', metalness: 0.9, roughness: 0.32 })

/** Topo da célula: o brilho fica no anel (ou na placa) e os terminais continuam de metal. */
function capTexture(round: boolean) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = round ? '#8a8a8a' : '#7a7a7a'
  g.fillRect(0, 0, 128, 128)
  if (round) {
    g.strokeStyle = '#fff'
    g.lineWidth = 17
    g.beginPath()
    g.arc(64, 64, 45, 0, Math.PI * 2)
    g.stroke()
    g.fillStyle = '#4c4c4c'
    g.beginPath()
    g.arc(64, 64, 24, 0, Math.PI * 2)
    g.fill()
  } else {
    g.fillStyle = '#fff'
    g.fillRect(12, 12, 104, 104)
    g.fillStyle = '#5a5a5a'
    g.fillRect(46, 20, 36, 16)
    g.fillRect(46, 92, 36, 16)
    g.beginPath()
    g.arc(64, 64, 9, 0, Math.PI * 2)
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
const capMaterials: Partial<Record<CellKind, THREE.MeshBasicMaterial>> = {}
const capMaterial = (kind: CellKind) =>
  (capMaterials[kind] ??= new THREE.MeshBasicMaterial({ map: capTexture(kind === 'round'), toneMapped: false }))

type CellKind = 'round' | 'prismatic'
type PackProps = {
  /** comprimento (x), largura (z) e altura (y) da bandeja */
  size: P3
  /** módulos em x e z */
  modules: [number, number]
  /** células por módulo em x e z */
  cells: [number, number]
  /** versão para tela pequena: menos células e maiores, para não virarem ruído */
  cellsTouch?: [number, number]
  kind?: CellKind
  state: XrayState
  position?: P3
  rotation?: P3
  /** eletrônica de controle e conectores na ponta +x */
  bms?: boolean
}

/**
 * Pack de bateria: bandeja de alumínio com travessas, módulos de células,
 * barramentos de cobre e eletrônica. As células acendem em sequência com a carga.
 * O topo aponta para +y; use `rotation` para deitar o pack.
 */
export function BatteryPack({ size: [L, W, H], modules: [mx, mz], cells, cellsTouch, kind = 'round', state, position, rotation, bms = true }: PackProps) {
  const [cx, cz] = (isCoarsePointer() && cellsTouch) || cells
  const cans = useRef<THREE.InstancedMesh>(null)
  const caps = useRef<THREE.InstancedMesh>(null)
  const root = useRef<THREE.Group>(null)
  const count = mx * mz * cx * cz

  const g = useMemo(() => {
    const wall = Math.min(0.05, W * 0.045)
    const head = bms ? Math.min(0.24, L * 0.12) : 0 // espaço da eletrônica
    const inner = [L - wall * 2 - head, W - wall * 2]
    const beam = wall * 0.7
    const mw = (inner[0] - beam * (mx - 1)) / mx
    const md = (inner[1] - beam * (mz - 1)) / mz
    const x0 = -L / 2 + wall
    const z0 = -W / 2 + wall

    // bandeja: moldura arredondada, fundo e aba com parafusos
    const outer = roundedRect(L, W, wall * 1.4) as THREE.Shape
    outer.holes = [roundedRect(L - wall * 2, W - wall * 2, wall * 0.6, new THREE.Path())]
    const frame = new THREE.ExtrudeGeometry(outer, { depth: H, bevelEnabled: true, bevelSize: wall * 0.12, bevelThickness: wall * 0.12, bevelSegments: 2, curveSegments: 6 })
    frame.rotateX(-Math.PI / 2)
    const tray = [frame, box([L - wall, H * 0.12, W - wall], [0, H * 0.06, 0])]
    for (let i = 1; i < mx; i++) tray.push(box([beam * 0.8, H * 0.92, inner[1]], [x0 + i * (mw + beam) - beam / 2, H * 0.46, 0]))
    for (let i = 1; i < mz; i++) tray.push(box([inner[0], H * 0.92, beam * 0.8], [x0 + inner[0] / 2, H * 0.46, z0 + i * (md + beam) - beam / 2]))

    const bolts: THREE.BufferGeometry[] = []
    const bolt = (x: number, z: number) => bolts.push(new THREE.CylinderGeometry(wall * 0.26, wall * 0.26, wall * 0.3, 6).translate(x, H + wall * 0.2, z))
    const nb = Math.max(4, Math.round(L / 0.24))
    for (let i = 0; i <= nb; i++) for (const s of [-1, 1]) bolt(-L / 2 + wall * 1.2 + ((L - wall * 2.4) * i) / nb, s * (W / 2 - wall / 2))

    // células e barramentos
    const px = mw / cx
    const pz = md / cz
    const spots: [number, number][] = []
    const bus: THREE.BufferGeometry[] = []
    for (let a = 0; a < mx; a++)
      for (let c = 0; c < cx; c++)
        for (let b = 0; b < mz; b++)
          for (let d = 0; d < cz; d++) {
            // células cilíndricas alternam meia posição, como num favo
            const hex = kind === 'round' ? (d % 2 ? 0.22 : -0.22) : 0
            spots.push([x0 + a * (mw + beam) + (c + 0.5 + hex) * px, z0 + b * (md + beam) + (d + 0.5) * pz])
          }
    const top = H * 0.9
    for (let a = 0; a < mx; a++)
      for (let b = 0; b < mz; b++) {
        const xm = x0 + a * (mw + beam) + mw / 2
        for (let d = 1; d < cz; d++) bus.push(box([mw * 0.95, H * 0.03, pz * 0.09], [xm, top + H * 0.02, z0 + b * (md + beam) + d * pz]))
      }
    const s = Math.min(px, pz)
    const can =
      kind === 'round'
        ? new THREE.CylinderGeometry(s * 0.46, s * 0.46, H * 0.78, 14, 1, true).translate(0, H * 0.12 + H * 0.39, 0)
        : new THREE.BoxGeometry(px * 0.9, H * 0.78, pz * 0.9).translate(0, H * 0.12 + H * 0.388, 0)
    const cap = (kind === 'round' ? new THREE.CircleGeometry(s * 0.46, 18) : new THREE.PlaneGeometry(px * 0.88, pz * 0.88)).rotateX(-Math.PI / 2).translate(0, top + H * 0.004, 0)

    const hx = L / 2 - wall - head / 2
    const control = bms ? merge([box([head * 0.8, H * 0.75, W * 0.5], [hx, H * 0.5, 0]), box([head * 0.55, H * 0.6, W * 0.16], [hx, H * 0.42, W * 0.36])]) : null
    const plugs = bms
      ? merge([
          box([head * 0.3, H * 0.4, W * 0.06], [hx, H * 0.95, W * 0.08]), box([head * 0.3, H * 0.4, W * 0.06], [hx, H * 0.95, -W * 0.08]),
          box([head * 0.14, H * 0.14, W * 0.3], [hx - head * 0.1, H * 0.92, W * 0.24]),
        ])
      : null
    return { tray: merge(tray), bolts: merge(bolts), bus: bus.length ? merge(bus) : null, can, cap, control, plugs, spots }
  }, [L, W, H, mx, mz, cx, cz, kind, bms])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    g.spots.forEach(([x, z], i) => {
      m.makeTranslation(x, 0, z)
      cans.current?.setMatrixAt(i, m)
      caps.current?.setMatrixAt(i, m)
      caps.current?.setColorAt(i, CELL_OFF)
    })
    for (const mesh of [cans.current, caps.current]) {
      if (!mesh) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [g])

  const tmp = useMemo(() => new THREE.Color(), [])
  const last = useRef(-1)
  useFrame(() => {
    // com a carroceria fechada o pack não aparece, então nem é desenhado
    if (root.current) root.current.visible = state.xray > 0
    const mesh = caps.current
    if (!mesh || state.xray <= 0) return
    // cheio ou vazio não pulsa: nada para atualizar
    const idle = state.charge <= 0 || state.charge >= 1
    if (idle && last.current === state.charge) return
    last.current = state.charge
    const soft = Math.max(1, count * 0.06) // a frente da carga ocupa algumas fileiras
    const lit = state.charge * (count + soft)
    const pulse = 0.8 + Math.sin(motion.idleTime * 4) * 0.2
    for (let i = 0; i < count; i++) {
      const k = THREE.MathUtils.clamp((lit - i) / soft, 0, 1)
      mesh.setColorAt(i, tmp.copy(CELL_OFF).lerp(VOLT, k < 1 ? k * pulse : 1))
    }
    mesh.instanceColor!.needsUpdate = true
  })

  return (
    <group ref={root} position={position} rotation={rotation}>
      <mesh geometry={g.tray} material={TRAY} />
      <mesh geometry={g.bolts} material={ALLOY} />
      {g.bus && <mesh geometry={g.bus} material={COPPER} />}
      <instancedMesh ref={cans} args={[g.can, CELL_CAN, count]} />
      <instancedMesh ref={caps} args={[g.cap, capMaterial(kind), count]} />
      {g.control && <mesh geometry={g.control} material={TRIM} />}
      {g.plugs && <mesh geometry={g.plugs} material={HV} />}
    </group>
  )
}

/** Conjunto motor, redutor e inversor, com aletas de arrefecimento. */
export function DriveUnit({ position, r, length }: { position: P3; r: number; length: number }) {
  const [metal, dark] = useMemo(() => {
    const fins: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(r * 0.9, r * 0.9, length * 0.62, 32)]
    for (let i = 0; i < 9; i++) fins.push(new THREE.CylinderGeometry(r, r, length * 0.025, 32).translate(0, (i / 8 - 0.5) * length * 0.56, 0))
    const m = merge(fins).rotateX(Math.PI / 2)
    const d = merge([
      new THREE.CylinderGeometry(r * 0.3, r * 0.3, length * 1.9, 16).rotateX(Math.PI / 2),
      new THREE.CylinderGeometry(r * 1.05, r * 0.95, length * 0.16, 32).rotateX(Math.PI / 2).translate(0, 0, length * 0.38),
      box([r * 1.5, r * 0.5, length * 0.6], [0, r * 1.15, 0]),
    ])
    return [m, d]
  }, [r, length])
  return (
    <group position={position}>
      <mesh geometry={metal} material={ALLOY} />
      <mesh geometry={dark} material={ALLOY_DARK} />
    </group>
  )
}
