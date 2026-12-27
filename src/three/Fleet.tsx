import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { PerspectiveCamera, RoundedBox, View } from '@react-three/drei'
import * as THREE from 'three'
import { isCoarsePointer } from '../lib/device'
import { drag, stepSpin } from '../lib/drag'
import { motion } from '../lib/motion'
import { BatteryPack, DriveUnit } from './Battery'
import { type BodySpec, buildBody, buildMasks } from './bodywork'
import { box, merge, type P2, type P3, plate, pod, rod, soften, spline, tube } from './geometry'
import { dashboard, Interior, rail, seat, steering } from './Interior'
import { ALLOY, ALLOY_DARK, HV, LED_AMBER, LED_RED, TRIM, useShellMaterials, type XrayState } from './materials'
import { type Footprint, Studio, StudioFloor } from './Studio'
import { WheelWell } from './Vehicles'
import { Wheel } from './Wheel'

/**
 * Frota pesada, em metros (frente para +x), com a mesma técnica do carro:
 * carroceria contínua e máscaras para vidros, portas e luzes.
 * Os três veículos ficam lado a lado no eixo x, a SPACING de distância;
 * a câmera acompanha motion.fleet.pos.
 */
const SPACING = 40
export const FLEET_KINDS = ['van', 'bus', 'truck'] as const
export type FleetKind = (typeof FLEET_KINDS)[number]

const FONT = '"Space Grotesk Variable", system-ui, sans-serif'

/** Texto plano sobre a lataria. Some no raio-x junto com a carroceria. */
function Lettering({ text, color, height, position, rotation, state, glow = false }: {
  text: string; color: string; height: number; position: P3; rotation?: P3; state: XrayState; glow?: boolean
}) {
  // redesenha quando a fonte da marca termina de carregar
  const [fontsReady, setFontsReady] = useState(false)
  useEffect(() => void document.fonts.ready.then(() => setFontsReady(true)), [])
  const [map, ratio] = useMemo(() => {
    const c = document.createElement('canvas')
    const g = c.getContext('2d')!
    const font = `600 100px ${FONT}`
    g.font = font
    c.width = Math.ceil(g.measureText(text).width) + 16
    c.height = 128
    g.font = font
    g.fillStyle = '#fff'
    g.textBaseline = 'middle'
    g.fillText(text, 8, 62)
    const t = new THREE.CanvasTexture(c)
    t.anisotropy = 8
    return [t, c.width / c.height] as const
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- fontsReady força o redesenho
  }, [text, fontsReady])
  useEffect(() => () => map.dispose(), [map])
  const mat = useRef<THREE.MeshStandardMaterial & THREE.MeshBasicMaterial>(null)
  useFrame(() => {
    if (mat.current) mat.current.opacity = 1 - state.xray * 0.92
  })
  return (
    <mesh position={position} rotation={rotation} renderOrder={1}>
      <planeGeometry args={[height * ratio, height]} />
      {glow ? (
        <meshBasicMaterial ref={mat} map={map} color={color} transparent depthWrite={false} toneMapped={false} />
      ) : (
        <meshStandardMaterial ref={mat} map={map} color={color} roughness={0.5} transparent depthWrite={false} />
      )}
    </mesh>
  )
}

const polygon = (c: CanvasRenderingContext2D, pts: P2[]) => {
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
}
const stroke = (c: CanvasRenderingContext2D, pts: P2[]) => pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))

/** Retrovisores dos dois lados, com haste. */
function mirrors(x: number, y: number, z: number, h: number, w: number) {
  return merge(
    [1, -1].flatMap((s) => [
      pod(-0.05, 0.07, () => ({ y: 0, w, h, n: 4 }), 12, 28).translate(x, y - h * 0.5, s * (z + w * 0.7)),
      rod([x - 0.12, y + h * 0.35, s * (z - 0.12)], [x, y + h * 0.3, s * (z + w * 0.5)], 0.022),
    ]),
  )
}

/* -------------------------------------------------------------------- van */

const VAN_AXLES = [1.9, -1.75]
const VAN: BodySpec = {
  back: -2.75,
  front: 2.85,
  halfWidth: 1.0,
  sill: 0.3,
  nose: [2.3, 0.98],
  arches: VAN_AXLES.map((x) => ({ x, y: 0.38, r: 0.45 })),
  belt: spline([[-2.8, 1.2], [0.8, 1.2], [1.8, 1.14], [2.85, 0.96]]),
  deck: spline([[-2.8, 1.25], [0.8, 1.25], [2.0, 1.22], [2.85, 1.0]]),
  roof: spline([[-2.8, 2.36], [-1, 2.42], [0.5, 2.41], [1.05, 2.33], [1.6, 1.86], [2.15, 1.34], [2.6, 0.85]]),
  cabin: [0.965, 0.87],
  flank: (_, y) => 0.985 + 0.015 * Math.exp(-(((y - 0.85) / 0.4) ** 2)) - 0.04 * Math.max(0, (0.5 - y) / 0.2) ** 2,
  round: [10, 14],
}

/** Van de entrega: bateria no assoalho, como no carro, motor no eixo dianteiro. */
function Van() {
  const state = motion.fleet.van
  const body = useMemo(() => buildBody(VAN), [])
  const [paint] = useShellMaterials(state, () => [
    {
      color: '#dfe5e2', roughness: 0.34, metalness: 0.25,
      masks: buildMasks(body, {
        side: (b) => {
          b.glass((c) => {
            c.moveTo(1.98, 1.3)
            c.lineTo(1.28, 1.98)
            c.quadraticCurveTo(1.18, 2.06, 1.05, 2.06)
            c.lineTo(0.78, 2.06)
            c.quadraticCurveTo(0.7, 2.06, 0.7, 1.98)
            c.lineTo(0.7, 1.34)
            c.quadraticCurveTo(0.7, 1.28, 0.78, 1.28)
            c.closePath()
          })
          b.trim((c) => { c.rect(1.5, 1.27, 0.04, 0.6); c.rect(-3, 0, 6, 0.42) })
          b.seam((c) => {
            stroke(c, [[0.62, 0.45], [0.62, 2.14], [1.12, 2.14]])
            stroke(c, [[1.4, 0.75], [1.62, 1.0], [2.1, 1.22]])
            stroke(c, [[0.5, 0.45], [0.5, 2.18], [-0.78, 2.18], [-0.78, 0.45]])
            stroke(c, [[-0.78, 1.5], [-2.35, 1.5]])
            stroke(c, [[2.32, 0.45], [2.42, 0.72], [2.5, 0.92]])
            stroke(c, [[-2.5, 0.45], [-2.5, 2.2]])
          }, 0.013)
          b.trim((c) => { c.roundRect(0.72, 1.08, 0.2, 0.045, 0.02); c.roundRect(0.24, 1.08, 0.2, 0.045, 0.02) })
          b.accent((c) => c.rect(-2.5, 0.5, 3.0, 0.03))
          b.light((c) => {
            polygon(c, [[2.42, 0.93], [2.9, 0.83], [2.9, 0.88]])
            c.rect(-2.9, 1.0, 0.27, 0.55)
          })
        },
        top: (b) => {
          b.glass((c) => polygon(c, [[2.2, -0.84], [2.24, 0], [2.2, 0.84], [1.2, 0.78], [1.14, 0], [1.2, -0.78]]))
          b.seam((c) => stroke(c, [[2.26, -0.88], [2.74, -0.8], [2.8, 0], [2.74, 0.8], [2.26, 0.88]]), 0.014)
        },
        front: (b) => {
          b.trim((c) => { c.rect(-0.62, 0.5, 1.24, 0.1); c.rect(-1, 0, 2, 0.42) })
          b.trim((c) => { for (const s of [-1, 1]) polygon(c, [[s * 0.86, 0.8], [s * 0.5, 0.79], [s * 0.54, 0.66], [s * 0.82, 0.64]]) })
          b.light((c) => {
            c.rect(-1, 0.85, 2, 0.028)
            for (const s of [-1, 1]) for (let i = 0; i < 2; i++) c.roundRect(s * (0.61 + i * 0.1) - 0.035, 0.7, 0.07, 0.05, 0.012)
          })
        },
        back: (b) => {
          b.glass((c) => { c.roundRect(-0.76, 1.5, 0.7, 0.55, 0.05); c.roundRect(0.06, 1.5, 0.7, 0.55, 0.05) })
          b.seam((c) => { stroke(c, [[0, 0.45], [0, 2.25]]); c.rect(-0.87, 0.45, 1.74, 1.8) }, 0.014)
          b.light((c) => { c.rect(-1, 1.0, 0.09, 0.55); c.rect(0.91, 1.0, 0.09, 0.55) })
          b.trim((c) => c.rect(-1, 0, 2, 0.42))
        },
      }),
    },
  ])
  const extras = useMemo(() => mirrors(1.62, 1.5, 0.98, 0.17, 0.11), [])
  const cable = useMemo(() => merge([0.06, -0.06].map((z) => tube([[1.2, 0.5, z], [1.4, 0.62, z], [1.65, 0.66, z], [1.85, 0.62, z]], 0.024, 24))), [])
  return (
    <group>
      <mesh geometry={body} material={paint} />
      <mesh geometry={extras} material={TRIM} />
      <Lettering text="voltio" color="#17201c" height={0.62} position={[-1.35, 1.0, 1.008]} state={state} />
      <Lettering text="voltio" color="#17201c" height={0.62} position={[-1.35, 1.0, -1.008]} rotation={[0, Math.PI, 0]} state={state} />
      {VAN_AXLES.flatMap((x) => [1, -1].map((s) => (
        <group key={`${x}${s}`}>
          <WheelWell x={x} y={0.38} r={0.447} z={s * 0.95} depth={0.36} state={state} />
          <Wheel r={0.38} w={0.25} position={[x, 0.38, s * 0.86]} />
        </group>
      )))}
      <BatteryPack size={[2.7, 1.5, 0.18]} modules={[5, 2]} cells={[4, 3]} cellsTouch={[2, 2]} kind="prismatic" state={state} position={[-0.1, 0.32, 0]} />
      <Interior
        state={state}
        build={() => [
          ...seat(1.05, 0.72, 0.45, 0.5, 1.05), ...seat(1.05, 0.72, -0.45, 0.5, 1.05),
          ...dashboard(1.88, 1.16, 1.5), ...steering(1.6, 1.2, 0.45, 0.2, 0.55),
          // encomendas no baú
          ...([[-2.1, 0.5, 0.55, 0.6], [-2.1, 1.02, 0.5, 0.42], [-1.45, 0.5, 0.6, 0.45], [-2.05, 0.5, -0.5, 0.75], [-1.3, 0.5, -0.55, 0.55], [-1.32, 1.06, -0.55, 0.4]] as const)
            .map(([x, y, z, s]) => box([s, s * 0.9, s], [x, y + s * 0.45, z])),
        ]}
      />
      <DriveUnit position={[1.9, 0.4, 0]} r={0.18} length={0.5} />
      <mesh geometry={cable} material={HV} />
    </group>
  )
}

/* ----------------------------------------------------------------- ônibus */

const BUS_AXLES = [3.55, -2.75]
const BUS: BodySpec = {
  back: -6,
  front: 6,
  halfWidth: 1.27,
  sill: 0.32,
  nose: [2.85, 2.8],
  arches: BUS_AXLES.map((x) => ({ x, y: 0.5, r: 0.59 })),
  belt: () => 1.2,
  deck: () => 1.24,
  roof: () => 3.08,
  cabin: [1.255, 1.19],
  flank: (_, y) => 1 - 0.03 * Math.max(0, (0.6 - y) / 0.28) ** 2,
  round: [18, 26],
}
const BUS_DOORS = [5.0, 0.55]

/** Ônibus urbano de 12 m: baterias no teto, pantógrafo para recarga rápida. */
function Bus() {
  const state = motion.fleet.bus
  const body = useMemo(() => buildBody(BUS), [])
  const [paint, fairing] = useShellMaterials(state, () => [
    {
      color: '#dfe5e2', roughness: 0.32, metalness: 0.25,
      masks: buildMasks(body, {
        side: (b) => {
          // faixa de janelas contínua, com vidros colados
          b.glass((c) => {
            c.moveTo(-5.55, 1.3)
            c.lineTo(6.1, 1.3)
            c.lineTo(6.1, 2.72)
            c.lineTo(-5.2, 2.72)
            c.quadraticCurveTo(-5.55, 2.72, -5.55, 2.4)
            c.closePath()
          })
          b.trim((c) => { for (const x of [-4.0, -2.45, -0.9, 1.95, 3.4]) c.rect(x, 1.3, 0.03, 1.42) })
          b.trim((c) => { for (const x of [-4.0, -2.45, 1.95]) c.rect(x, 2.3, 1.5, 0.018) })
          b.seam((c) => {
            for (const x of [-5.3, -3.7, -1.8, -0.55, 1.6, 2.65, 4.4]) stroke(c, [[x, 0.42], [x, 1.22]])
            stroke(c, [[-5.9, 1.22], [5.9, 1.22]])
            for (let i = 0; i < 6; i++) stroke(c, [[-5.15, 0.75 + i * 0.05], [-4.15, 0.75 + i * 0.05]])
          }, 0.014)
          b.trim((c) => c.rect(-7, 0, 14, 0.4))
          b.accent((c) => { c.rect(-5.7, 0.47, 2.3, 0.045); c.rect(-2.1, 0.47, 5.0, 0.045); c.rect(4.2, 0.47, 1.6, 0.045) })
          b.light((c) => { polygon(c, [[5.75, 0.98], [6.1, 0.94], [6.1, 1.0]]); c.rect(-6.1, 0.85, 0.2, 0.5) })
        },
        right: (b) => {
          // portas de passageiros, do piso ao teto
          for (const x of BUS_DOORS) {
            b.trim((c) => c.rect(x - 0.66, 0.36, 1.32, 2.4))
            b.glass((c) => { c.roundRect(x - 0.6, 0.46, 0.56, 2.2, 0.05); c.roundRect(x + 0.04, 0.46, 0.56, 2.2, 0.05) })
          }
        },
        top: (b) => b.seam((c) => { for (let x = -5; x < 6; x += 2) stroke(c, [[x, -1.2], [x, 1.2]]) }, 0.014),
        front: (b) => {
          b.glass((c) => c.roundRect(-1.3, 1.12, 2.6, 1.72, 0.12))
          b.trim((c) => { c.rect(-1.3, 0, 2.6, 0.5); for (const s of [-1, 1]) polygon(c, [[s * 1.3, 1.0], [s * 0.72, 0.96], [s * 0.78, 0.76], [s * 1.3, 0.74]]) })
          b.seam((c) => stroke(c, [[-1.3, 0.6], [1.3, 0.6]]), 0.014)
          b.light((c) => {
            for (const s of [-1, 1]) { c.rect(Math.min(s * 0.74, s * 1.3), 0.955, 0.56, 0.03); for (let i = 0; i < 2; i++) c.roundRect(s * (0.92 + i * 0.15) - 0.05, 0.81, 0.1, 0.07, 0.02) }
          })
        },
        back: (b) => {
          b.glass((c) => c.roundRect(-0.95, 1.75, 1.9, 0.85, 0.1))
          b.trim((c) => c.rect(-1.3, 0, 2.6, 0.5))
          b.seam((c) => { c.rect(-0.95, 0.6, 1.9, 0.95); for (let i = 0; i < 7; i++) stroke(c, [[-0.6, 0.8 + i * 0.07], [0.6, 0.8 + i * 0.07]]) }, 0.016)
          b.light((c) => { c.rect(-1.3, 0.85, 0.24, 0.5); c.rect(1.06, 0.85, 0.24, 0.5) })
        },
      }),
    },
    { color: '#cdd5d1', roughness: 0.34, metalness: 0.25 },
  ])
  const g = useMemo(() => {
    const cover = plate(soften([[-5.0, 3.0], [-4.75, 3.42], [3.55, 3.42], [4.1, 3.0]], 0.3), 1.9, 0.07)
    // pantógrafo articulado, recolhido
    const arm = (z: number) => [rod([4.35, 3.22, z], [5.05, 3.36, z], 0.022), rod([5.05, 3.36, z], [4.45, 3.5, z * 0.8], 0.018)]
    const panto = merge([
      ...arm(0.35), ...arm(-0.35), box([0.9, 0.05, 0.9], [4.7, 3.14, 0]),
      ...[4.38, 4.52].map((x) => rod([x, 3.52, -0.75], [x, 3.52, 0.75], 0.024)),
      ...[-0.6, 0, 0.6].map((z) => rod([4.32, 3.52, z], [4.58, 3.52, z], 0.014)),
    ])
    const cable = merge([0.09, -0.09].map((z) => tube([[-4.7, 3.2, z], [-5.3, 3.0, z], [-5.55, 2.2, z], [-5.4, 1.0, z], [-4.2, 0.62, z], [-3.0, 0.72, z]], 0.035, 64)))
    return { cover, panto, cable, mirrors: mirrors(5.95, 2.65, 1.27, 0.26, 0.13) }
  }, [])
  return (
    <group>
      <mesh geometry={body} material={paint} />
      <mesh geometry={g.cover} material={fairing} />
      <mesh geometry={g.panto} material={ALLOY} />
      <mesh geometry={g.mirrors} material={TRIM} />
      <mesh geometry={g.cable} material={HV} />
      <Lettering text="12 Terminal Centro" color="#ffb547" height={0.23} position={[6.012, 2.62, 0]} rotation={[0, Math.PI / 2, 0]} state={state} glow />
      <Lettering text="voltio" color="#17201c" height={0.62} position={[-1.2, 0.86, 1.276]} state={state} />
      <Lettering text="voltio" color="#17201c" height={0.62} position={[0.6, 0.86, -1.276]} rotation={[0, Math.PI, 0]} state={state} />
      {BUS_AXLES.flatMap((x) => [1, -1].map((s) => (
        <group key={`${x}${s}`}>
          <WheelWell x={x} y={0.5} r={0.586} z={s * 1.2} depth={0.5} state={state} />
          <Wheel r={0.5} w={0.32} position={[x, 0.5, s * 1.07]} style="heavy" />
        </group>
      )))}
      {[-3.3, -0.45, 2.4].map((x) => (
        <BatteryPack key={x} size={[2.6, 1.8, 0.26]} modules={[3, 2]} cells={[4, 3]} cellsTouch={[2, 2]} kind="prismatic" state={state} position={[x, 3.09, 0]} />
      ))}
      <Interior
        state={state}
        build={() => [
          ...[-4.6, -3.75, -1.7, -0.9, 1.7, 2.5].flatMap((x) => [0.86, 0.42, -0.42, -0.86].flatMap((z) => (x > 0 && z > 0 && x < 1.6 ? [] : seat(x, 0.78, z, 0.42, 0.95)))),
          ...seat(4.55, 0.95, -0.6, 0.5, 1.1), ...dashboard(5.45, 1.2, 1.9), ...steering(5.12, 1.28, -0.6, 0.24, 0.9),
          // corrimãos
          ...[0.25, -0.25].map((z) => rail([[-4.8, 2.35, z], [0, 2.35, z], [4.2, 2.35, z]])),
          ...[-3.2, -0.2, 1.3, 3.2].flatMap((x) => [0.25, -0.25].map((z) => rod([x, 0.5, z], [x, 2.35, z], 0.018, 0.018, 8))),
        ]}
      />
      <DriveUnit position={[-2.75, 0.52, 0]} r={0.26} length={0.8} />
    </group>
  )
}

/* --------------------------------------------------------------- caminhão */

const CAB_X = 4.3
/** Cabine centrada na origem; o grupo é deslocado para CAB_X. */
const CAB: BodySpec = {
  back: -1.15,
  front: 1.22,
  halfWidth: 1.25,
  sill: 0.62,
  nose: [3.5, 3.2],
  arches: [{ x: 0.05, y: 0.52, r: 0.64 }],
  belt: () => 1.95,
  deck: () => 2.0,
  roof: spline([[-1.2, 3.86], [0.1, 3.8], [0.8, 3.6], [1.25, 3.36]]),
  cabin: [1.235, 1.12],
  flank: (_, y) => 1 - 0.03 * Math.max(0, (0.95 - y) / 0.33) ** 2,
  round: [9, 12],
}
const TRAILER = { x0: -5.3, x1: 2.9, y0: 1.2, y1: 4.0, w: 2.55 }

/** Caminhão pesado: baterias nas laterais do chassi, entre os eixos. */
function Truck() {
  const state = motion.fleet.truck
  const cab = useMemo(() => buildBody(CAB), [])
  const [paint, trailer, skirt] = useShellMaterials(state, () => [
    {
      color: '#5b6864', roughness: 0.3, metalness: 0.8,
      masks: buildMasks(cab, {
        side: (b) => {
          b.glass((c) => {
            c.moveTo(-0.12, 2.1)
            c.lineTo(0.98, 2.02)
            c.quadraticCurveTo(1.04, 2.02, 1.02, 2.1)
            c.lineTo(0.84, 2.9)
            c.quadraticCurveTo(0.82, 2.98, 0.72, 2.98)
            c.lineTo(-0.04, 2.98)
            c.quadraticCurveTo(-0.12, 2.98, -0.12, 2.9)
            c.closePath()
          })
          b.seam((c) => {
            stroke(c, [[-0.24, 1.3], [-0.24, 3.08], [0.9, 3.08], [1.1, 2.0], [1.08, 1.45], [0.62, 1.22]])
            stroke(c, [[-1.2, 3.2], [-0.24, 3.2]])
          }, 0.014)
          b.trim((c) => { c.roundRect(-0.18, 1.86, 0.24, 0.05, 0.02); c.rect(-1.3, 0, 2.6, 0.72); c.rect(-1.2, 0.95, 0.5, 0.03) })
          b.light((c) => polygon(c, [[0.98, 1.3], [1.3, 1.2], [1.3, 1.25]]))
        },
        top: (b) => b.seam((c) => c.roundRect(-0.6, -0.45, 0.8, 0.9, 0.08), 0.014),
        front: (b) => {
          b.glass((c) => c.roundRect(-1.2, 2.02, 2.4, 1.02, 0.14))
          b.trim((c) => { c.roundRect(-0.72, 1.3, 1.44, 0.5, 0.06); c.rect(-1.3, 0, 2.6, 0.82) })
          b.trim((c) => { for (const s of [-1, 1]) polygon(c, [[s * 1.3, 1.2], [s * 0.8, 1.16], [s * 0.86, 0.94], [s * 1.3, 0.94]]) })
          b.seam((c) => { for (let i = 0; i < 4; i++) stroke(c, [[-0.66, 1.4 + i * 0.1], [0.66, 1.4 + i * 0.1]]) }, 0.01)
          b.light((c) => {
            c.rect(-1.3, 1.215, 2.6, 0.03)
            for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.roundRect(s * (0.92 + i * 0.1) - 0.035, 1.0, 0.07, 0.09, 0.015)
          })
        },
        back: () => {},
      }, 1024),
    },
    { color: '#dfe5e2', roughness: 0.4, metalness: 0.2, clearcoat: 0.6 },
    { color: '#39423f', roughness: 0.4, metalness: 0.7, clearcoat: 0.5 },
  ])
  const g = useMemo(() => {
    const { x0, x1, y0, y1, w } = TRAILER
    const L = x1 - x0
    const cx = (x0 + x1) / 2
    const h = w / 2
    // perfis de alumínio nas arestas do baú, portas e ferragens
    const rails: THREE.BufferGeometry[] = [y0 + 0.05, y1 - 0.04].flatMap((y) => [1, -1].map((s) => box([L, 0.12, 0.04], [cx, y, s * h])))
    for (const s of [1, -1]) {
      rails.push(box([0.07, y1 - y0, 0.07], [x1 - 0.03, (y0 + y1) / 2, s * (h - 0.02)]), box([0.07, y1 - y0, 0.07], [x0 + 0.03, (y0 + y1) / 2, s * (h - 0.02)]))
      for (const z of [0.35, 0.85]) rails.push(rod([x0 - 0.03, y0 + 0.1, s * z], [x0 - 0.03, y1 - 0.1, s * z], 0.02))
    }
    rails.push(box([0.02, y1 - y0, 0.02], [x0, (y0 + y1) / 2, 0]))
    const chassis = [
      box([9.4, 0.24, 0.1], [-0.2, 0.92, 0.42]), box([9.4, 0.24, 0.1], [-0.2, 0.92, -0.42]),
      ...[-4.6, -3.3, -1.5, 0, 1.5, 3].map((x) => box([0.12, 0.18, 0.84], [x, 0.92, 0])),
      box([0.1, 0.14, 2.4], [-5.2, 0.62, 0]), box([0.08, 0.5, 0.08], [-5.18, 0.85, 0.6]), box([0.08, 0.5, 0.08], [-5.18, 0.85, -0.6]),
      // para-lamas do eixo traseiro
      ...[1, -1].map((s) => box([2.7, 0.04, 0.5], [-3.35, 1.13, s * 1.0])),
    ]
    const side = plate(soften([[-1.5, 0.42], [3.0, 0.42], [3.0, 1.16], [-1.5, 1.16]], 0.08), 0.02, 0.015)
    const skirts = merge([1.23, -1.23].map((z) => side.clone().translate(0, 0, z)))
    const cable = merge([0.12, -0.12].map((z) => tube([[-1.3, 0.8, z * 4], [-1.9, 0.82, z * 2], [-2.5, 0.8, z], [-3.1, 0.75, z]], 0.035, 32)))
    const lights = merge([1, -1].flatMap((s) => [box([0.03, 0.12, 0.42], [-5.27, 0.72, s * 0.95])]))
    // luzes de posição âmbar ao longo do baú
    const markers = merge([1, -1].flatMap((s) => [-4.9, -3.3, -1.7, -0.1, 1.5].map((x) => box([0.09, 0.03, 0.015], [x, 1.25, s * 1.3]))))
    return { rails: merge(rails), chassis: merge(chassis), skirts, cable, lights, markers, mirrors: mirrors(CAB_X + 0.98, 2.95, 1.24, 0.32, 0.12) }
  }, [])
  const { x0, x1, y0, y1, w } = TRAILER
  return (
    <group>
      <mesh geometry={cab} material={paint} position={[CAB_X, 0, 0]} />
      <RoundedBox args={[x1 - x0, y1 - y0, w]} radius={0.05} smoothness={3} position={[(x0 + x1) / 2, (y0 + y1) / 2, 0]} material={trailer} />
      <mesh geometry={g.rails} material={ALLOY} />
      <mesh geometry={g.chassis} material={ALLOY_DARK} />
      <mesh geometry={g.skirts} material={skirt} />
      <mesh geometry={g.mirrors} material={TRIM} />
      <mesh geometry={g.cable} material={HV} />
      <mesh geometry={g.lights} material={LED_RED} />
      <mesh geometry={g.markers} material={LED_AMBER} />
      <Lettering text="voltio" color="#17201c" height={1.5} position={[-1.2, 2.68, w / 2 + 0.01]} state={state} />
      <Lettering text="voltio" color="#17201c" height={1.5} position={[-1.2, 2.68, -w / 2 - 0.01]} rotation={[0, Math.PI, 0]} state={state} />
      {[CAB_X + 0.05, -2.75, -4.0].flatMap((x) => [1, -1].map((s) => (
        <Wheel key={`${x}${s}`} r={0.52} w={0.34} position={[x, 0.52, s * 1.05]} style="heavy" />
      )))}
      {[1, -1].map((s) => (
        <group key={s}>
          <WheelWell x={CAB_X + 0.05} y={0.52} r={0.636} z={s * 1.2} depth={0.5} state={state} />
          <BatteryPack
            size={[4.3, 0.68, 0.42]} modules={[5, 1]} cells={[4, 3]} cellsTouch={[3, 2]} kind="prismatic" bms={false} state={state}
            position={[0.75, 0.79, s * 0.76]} rotation={[(s * Math.PI) / 2, 0, 0]}
          />
        </group>
      ))}
      <Interior
        state={state}
        build={() => [
          ...seat(4.25, 1.62, 0.55, 0.52, 1.1), ...seat(4.25, 1.62, -0.55, 0.52, 1.1),
          ...dashboard(5.12, 2.05, 1.9), ...steering(4.82, 2.1, 0.55, 0.24, 0.8),
        ]}
      />
      <DriveUnit position={[-2.75, 0.55, 0]} r={0.28} length={0.8} />
      <DriveUnit position={[-4.0, 0.55, 0]} r={0.28} length={0.8} />
    </group>
  )
}

/** Enquadramento de cada veículo, longe (exterior) e perto (raio-x), em coordenadas locais. */
const SHOTS: Record<FleetKind, { far: P3; near: P3; look: P3; lookNear: P3 }> = {
  van: { far: [6.4, 2.3, 8.9], near: [5.6, 8.4, 9], look: [0, 1.1, 0], lookNear: [0, 0.6, 0] },
  bus: { far: [13, 3.6, 16.5], near: [9.5, 14, 14], look: [0, 1.6, 0], lookNear: [0, 2.2, 0] },
  truck: { far: [12.6, 3.4, 15], near: [8, 3.6, 17.2], look: [0, 1.9, 0], lookNear: [0.2, 1.7, 0] },
}

const tires = (axles: number[], z: number, l: number, w: number) =>
  axles.flatMap((x) => [z, -z].map((zz): [number, number, number, number] => [x, zz, l, w]))
const FOOTPRINTS: Record<FleetKind, Footprint & { size: number }> = {
  van: { size: 14, body: [5.5, 2.0], tires: tires(VAN_AXLES, 0.86, 0.4, 0.26) },
  bus: { size: 26, body: [12, 2.5], tires: tires(BUS_AXLES, 1.07, 0.5, 0.34) },
  truck: { size: 26, body: [10.7, 2.5], tires: tires([4.35, -2.75, -4.0], 1.05, 0.5, 0.36), density: 0.75 },
}

function FleetRig() {
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const [look, goal, focus, a, b, c2] = useMemo(() => Array.from({ length: 6 }, () => new THREE.Vector3()), [])

  useFrame((_, dt) => {
    const c = cam.current
    if (!c) return
    const f = motion.fleet
    const i = Math.min(2, Math.round(f.pos))
    const kind = FLEET_KINDS[i]
    const shot = SHOTS[kind]
    const x = f[kind].xray
    const baseX = f.pos * SPACING
    goal.copy(a.set(...shot.far)).lerp(b.set(...shot.near), x)
    goal.x += baseX + motion.mouse.x * 0.8
    goal.y += -motion.mouse.y * 0.5
    focus.copy(a.set(...shot.look)).lerp(c2.set(...shot.lookNear), x)
    focus.x += baseX
    const k = 1 - Math.exp(-4 * dt)
    c.position.lerp(goal, k)
    look.lerp(focus, k)
    c.lookAt(look)
  })
  return <PerspectiveCamera ref={cam} makeDefault position={SHOTS.van.far} fov={34} zoom={isCoarsePointer() ? 1.08 : 1} near={1} far={120} />
}

function Lineup() {
  const groups = useRef<(THREE.Group | null)[]>([])
  useFrame((_, dt) => {
    const yaw = stepSpin(drag.fleet, dt)
    groups.current.forEach((g) => g && (g.rotation.y = -0.2 + yaw))
  })
  return [Van, Bus, Truck].map((V, i) => (
    <group key={i} ref={(g) => void (groups.current[i] = g)} position={[i * SPACING, 0, 0]}>
      <V />
      <StudioFloor {...FOOTPRINTS[FLEET_KINDS[i]]} state={motion.fleet[FLEET_KINDS[i]]} />
    </group>
  ))
}

export function FleetView({ className }: { className?: string }) {
  return (
    <View className={className}>
      <FleetRig />
      <Studio s={1.8} />
      <Lineup />
    </View>
  )
}
