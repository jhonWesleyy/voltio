import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PerspectiveCamera, View } from '@react-three/drei'
import * as THREE from 'three'
import { isCoarsePointer } from '../lib/device'
import { drag, stepSpin } from '../lib/drag'
import { motion } from '../lib/motion'
import { BatteryPack, DriveUnit } from './Battery'
import { type BodySpec, buildBody, buildMasks } from './bodywork'
import { box, merge, type P2, type P3, plate, pod, rod, soften, spline, tube } from './geometry'
import { ALLOY, ALLOY_DARK, HV, LED_AMBER, LED_RED, LED_WHITE, LINER, TRIM, useShellMaterials, type XrayState } from './materials'
import { dashboard, Interior, seat, steering } from './Interior'
import { type Footprint, Studio, StudioFloor } from './Studio'
import { Wheel } from './Wheel'

const damp = THREE.MathUtils.damp
const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2))

/** Caixa de roda: forro escuro atrás do pneu. */
export function WheelWell({ x, y, r, z, depth, state }: { x: number; y: number; r: number; z: number; depth: number; state: XrayState }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(() => {
    if (ref.current) ref.current.visible = state.xray < 0.4
  })
  return (
    <mesh ref={ref} position={[x, y, Math.sign(z) * (Math.abs(z) - depth / 2)]} rotation={[Math.PI / 2, 0, 0]} material={LINER}>
      <cylinderGeometry args={[r, r, depth, 40, 1, true, Math.PI / 2, Math.PI]} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ carro */

const AXLE = 1.46
const CAR: BodySpec = {
  back: -2.36,
  front: 2.34,
  halfWidth: 0.95,
  sill: 0.21,
  nose: [0.88, 0.6],
  arches: [{ x: AXLE, y: 0.36, r: 0.415 }, { x: -AXLE, y: 0.36, r: 0.415 }],
  belt: spline([[-2.4, 0.93], [-1.5, 0.93], [-0.2, 0.89], [1.0, 0.85], [1.8, 0.75], [2.4, 0.62]]),
  deck: spline([[-2.4, 1.0], [-1.6, 1.0], [0, 0.96], [1.05, 0.95], [1.7, 0.85], [2.4, 0.66]]),
  roof: spline([[-2.4, 0.86], [-2.05, 1.0], [-1.5, 1.21], [-0.9, 1.37], [-0.3, 1.43], [0.2, 1.375], [0.7, 1.13], [1.12, 0.88], [1.6, 0.6]]),
  cabin: [0.8, 0.56],
  flank: (x, y) =>
    0.965 +
    0.035 * bump(y, 0.62, 0.3) - // barriga da lateral
    0.05 * Math.max(0, (0.36 - y) / 0.16) ** 2 - // recolhe na soleira
    0.02 * bump(y, 0.42, 0.09) * bump(x, 0, 1.0) + // cava da porta, pega a luz de baixo
    0.022 * (bump(x, AXLE, 0.5) + 1.3 * bump(x, -AXLE, 0.55)) * bump(y, 0.72, 0.22), // ombros dos para-lamas
  round: [5.5, 9],
}

function carMasks(geo: THREE.BufferGeometry) {
  const line = (c: CanvasRenderingContext2D, pts: P2[]) => pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  return buildMasks(geo, {
    side: (b) => {
      // vidros laterais numa peça só, com a coluna central embutida
      b.glass((c) => {
        c.moveTo(0.93, 0.935)
        c.bezierCurveTo(0.62, 1.12, 0.36, 1.27, 0.1, 1.315)
        c.bezierCurveTo(-0.3, 1.37, -0.75, 1.335, -1.05, 1.265)
        c.bezierCurveTo(-1.35, 1.18, -1.55, 1.1, -1.66, 1.02)
        c.bezierCurveTo(-1.64, 0.985, -1.55, 0.975, -1.4, 0.972)
        c.bezierCurveTo(-0.6, 0.955, 0.3, 0.925, 0.93, 0.9)
        c.closePath()
      })
      b.trim((c) => line(c, [[-0.36, 0.9], [-0.29, 0.9], [-0.37, 1.36], [-0.44, 1.36]]))
      // portas, tampa de carga, capô e para-choques
      b.seam((c) => {
        c.moveTo(0.93, 0.9)
        c.bezierCurveTo(0.95, 0.7, 0.93, 0.45, 0.86, 0.3)
        c.lineTo(-0.98, 0.3)
        c.bezierCurveTo(-1.0, 0.55, -0.9, 0.7, -1.02, 0.82)
        c.bezierCurveTo(-1.12, 0.92, -1.3, 0.95, -1.4, 0.97)
        line(c, [[-0.33, 0.92], [-0.3, 0.6], [-0.33, 0.3]])
        line(c, [[1.88, 0.42], [2.02, 0.6], [2.06, 0.74]])
        line(c, [[-1.89, 0.42], [-2.04, 0.62], [-2.12, 0.8]])
        c.roundRect(-1.86, 0.8, 0.17, 0.12, 0.03)
      })
      b.seam((c) => {
        c.roundRect(0.0, 0.79, -0.21, 0.03, 0.015)
        c.roundRect(-0.68, 0.805, -0.21, 0.03, 0.015)
      }, 0.007)
      b.trim((c) => c.rect(-3, 0, 6, 0.275))
      b.light((c) => {
        c.moveTo(1.92, 0.628); c.quadraticCurveTo(2.15, 0.575, 2.3, 0.56); c.lineTo(2.6, 0.56); c.lineTo(2.6, 0.58); c.lineTo(2.3, 0.58); c.quadraticCurveTo(2.15, 0.595, 1.92, 0.628)
        c.moveTo(-1.95, 0.825); c.lineTo(-2.6, 0.8); c.lineTo(-2.6, 0.826); c.closePath()
      })
    },
    top: (b) => {
      // para-brisa e teto de vidro contínuos até a traseira
      b.glass((c) => {
        c.moveTo(1.1, 0)
        c.bezierCurveTo(1.09, 0.4, 1.04, 0.6, 0.94, 0.68)
        c.bezierCurveTo(0.6, 0.6, 0.3, 0.535, 0, 0.505)
        c.lineTo(-1.0, 0.505)
        c.bezierCurveTo(-1.4, 0.53, -1.7, 0.56, -1.88, 0.6)
        c.quadraticCurveTo(-1.97, 0.3, -1.97, 0)
        c.quadraticCurveTo(-1.97, -0.3, -1.88, -0.6)
        c.bezierCurveTo(-1.7, -0.56, -1.4, -0.53, -1.0, -0.505)
        c.lineTo(0, -0.505)
        c.bezierCurveTo(0.3, -0.535, 0.6, -0.6, 0.94, -0.68)
        c.bezierCurveTo(1.04, -0.6, 1.09, -0.4, 1.1, 0)
      })
      b.trim((c) => { c.rect(0.12, -0.5, 0.05, 1); c.rect(-1.08, -0.5, 0.04, 1) })
      b.seam((c) => {
        c.moveTo(1.1, 0.74); c.bezierCurveTo(1.6, 0.76, 1.95, 0.72, 2.12, 0.6)
        c.quadraticCurveTo(2.2, 0.3, 2.2, 0); c.quadraticCurveTo(2.2, -0.3, 2.12, -0.6)
        c.bezierCurveTo(1.95, -0.72, 1.6, -0.76, 1.1, -0.74)
        c.moveTo(-1.9, 0.68); c.lineTo(-2.3, 0.7); c.moveTo(-1.9, -0.68); c.lineTo(-2.3, -0.7)
      })
    },
    front: (b) => {
      // assinatura de luz fina, faróis e tomada de ar inferior
      b.light((c) => c.rect(-1, 0.56, 2, 0.02))
      b.trim((c) => {
        for (const s of [-1, 1]) { c.moveTo(s * 0.64, 0.51); c.lineTo(s * 0.34, 0.495); c.lineTo(s * 0.38, 0.435); c.lineTo(s * 0.6, 0.43); c.closePath() }
        c.moveTo(-0.6, 0.36); c.lineTo(0.6, 0.36); c.lineTo(0.7, 0.27); c.lineTo(-0.7, 0.27); c.closePath()
        c.rect(-1, 0, 2, 0.25)
      })
      b.light((c) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.roundRect(s * (0.41 + i * 0.075) - 0.025, 0.455, 0.05, 0.03, 0.008) })
    },
    back: (b) => {
      b.trim((c) => { c.rect(-1, 0.785, 2, 0.056); c.rect(-1, 0, 2, 0.36); c.rect(-0.27, 0.5, 0.54, 0.14) })
      b.light((c) => c.rect(-1, 0.8, 2, 0.026))
    },
  })
}

/** Sedã elétrico genérico: bateria plana no assoalho, motor no eixo traseiro. */
export function Car() {
  const state = motion.vehicles.car
  const body = useMemo(() => buildBody(CAR), [])
  const [paint, gloss] = useShellMaterials(state, () => [
    { color: '#b4beba', roughness: 0.3, metalness: 0.75, masks: carMasks(body) },
    { color: '#0b0f0e', roughness: 0.15, metalness: 0.2 },
  ])
  const mirror = useMemo(() => pod(0, 0.2, (t) => ({ y: 0, w: 0.115, h: 0.062 - t * 0.012, n: 3 }), 20, 24), [])
  const cable = useMemo(() => merge([0.05, -0.05].map((z) => tube([[-1.0, 0.33, z], [-1.15, 0.42, z], [-1.3, 0.5, z * 1.4], [-1.4, 0.52, z * 1.4]], 0.018, 24))), [])
  return (
    <group>
      <mesh geometry={body} material={paint} />
      {[1, -1].map((z) => (
        <group key={z}>
          <mesh geometry={mirror} material={gloss} position={[0.7, 0.99, z * 1.0]} />
          <mesh position={[0.79, 0.945, z * 0.9]} rotation={[z * 0.35, 0, 0]} material={gloss}>
            <boxGeometry args={[0.07, 0.02, 0.17]} />
          </mesh>
          {[AXLE, -AXLE].map((x) => (
            <group key={x}>
              <WheelWell x={x} y={0.36} r={0.412} z={z * 0.9} depth={0.36} state={state} />
              <Wheel r={0.36} w={0.245} position={[x, 0.36, z * 0.815]} />
            </group>
          ))}
        </group>
      ))}
      <BatteryPack size={[2.12, 1.36, 0.13]} modules={[4, 2]} cells={[6, 8]} cellsTouch={[4, 5]} state={state} position={[0, 0.2, 0]} />
      <Interior
        state={state}
        build={() => [
          ...seat(0.12, 0.42, 0.38), ...seat(0.12, 0.42, -0.38),
          ...seat(-0.82, 0.44, 0, 1.22, 0.95),
          ...dashboard(0.86, 0.82, 1.35), ...steering(0.62, 0.84, 0.38, 0.17, 0.4),
        ]}
      />
      <DriveUnit position={[-AXLE, 0.36, 0]} r={0.16} length={0.46} />
      <mesh geometry={cable} material={HV} />
    </group>
  )
}

/* ------------------------------------------------------------------- moto */

const MOTO_WHEEL = 0.44
/** Moto elétrica genérica: bateria no quadro, motor no cubo da roda traseira. */
export function Moto() {
  const state = motion.vehicles.moto
  const [paint, cover, seat] = useShellMaterials(state, () => [
    { color: '#b4beba', roughness: 0.3, metalness: 0.75 },
    { color: '#2b3230', roughness: 0.42, metalness: 0.8, clearcoat: 0.3 },
    { color: '#0d100f', roughness: 0.75, metalness: 0, clearcoat: 0 },
  ])
  const g = useMemo(() => {
    const tankTop = spline([[-0.36, 1.1], [-0.1, 1.2], [0.2, 1.32], [0.42, 1.34], [0.62, 1.2]])
    const tankLow = spline([[-0.36, 1.02], [0, 1.0], [0.3, 0.98], [0.62, 1.08]])
    const tankW = spline([[-0.36, 0.1], [-0.1, 0.13], [0.2, 0.215], [0.42, 0.225], [0.62, 0.12]])
    const tank = pod(-0.38, 0.62, (t) => {
      const x = -0.38 + t
      return { y: (tankTop(x) + tankLow(x)) / 2, h: (tankTop(x) - tankLow(x)) / 2, w: tankW(x), n: 2.7 }
    }, 56, 48)
    // rabeta curta e erguida
    const tail = pod(-1.02, -0.28, (t) => ({ y: 1.17 - t * 0.13, h: 0.05 + t * 0.03, w: 0.055 + Math.sin(t * 2.4) * 0.07, n: 3 }), 40, 32)
    const saddle = pod(-0.92, -0.18, (t) => ({ y: 1.215 - Math.sin(t * Math.PI * 0.62) * 0.09 + t * 0.03, h: 0.045, w: 0.09 + Math.sin(t * 2.6) * 0.055, n: 2.8 }), 40, 32)
    const spar = (z: number) =>
      plate(
        soften([[0.6, 1.2], [0.63, 1.1], [0.42, 0.97], [0.02, 0.93], [-0.29, 0.75], [-0.36, 0.52], [-0.5, 0.54], [-0.46, 0.84], [-0.22, 1.03], [0.2, 1.07], [0.5, 1.22]], 0.08),
        0.03, 0.018,
        [soften([[0.44, 1.12], [0.4, 1.03], [0.06, 0.99], [0.16, 1.03]], 0.02), soften([[-0.1, 0.96], [-0.32, 0.8], [-0.38, 0.8], [-0.2, 0.97]], 0.02)],
      ).translate(0, 0, z)
    const frame = merge([
      spar(0.17), spar(-0.17),
      box([0.12, 0.16, 0.34], [-0.43, 0.64, 0]),
      rod([0.55, 1.28, 0], [0.63, 1.04, 0], 0.055),
      // subquadro do banco
      rod([-0.35, 0.95, 0.1], [-0.92, 1.12, 0.05], 0.016), rod([-0.35, 0.95, -0.1], [-0.92, 1.12, -0.05], 0.016),
    ])
    const arm = (z: number) => plate(
        soften([[-0.38, 0.7], [-0.36, 0.55], [-0.88, 0.39], [-1.03, 0.4], [-1.03, 0.48], [-0.86, 0.52]], 0.05), 0.026, 0.014,
        [soften([[-0.47, 0.63], [-0.82, 0.49], [-0.82, 0.455], [-0.47, 0.565]], 0.02)],
      ).translate(0, 0, z)
    const swing = merge([arm(0.14), arm(-0.14)])

    const ax: P3 = [0.95, MOTO_WHEEL, 0]
    const top: P3 = [0.595, 1.3, 0]
    const along = (k: number, z: number): P3 => [ax[0] + (top[0] - ax[0]) * k, ax[1] + (top[1] - ax[1]) * k, z]
    // garfo invertido: bengala polida embaixo, bainha escura em cima
    const stanchion = merge([0.125, -0.125].flatMap((z) => [rod(along(0.02, z), along(0.5, z), 0.021), plate(soften([[-0.035, -0.05], [0.035, -0.05], [0.03, 0.08], [-0.03, 0.08]], 0.02), 0.03, 0.008).rotateZ(0.39).translate(...along(0.01, z))]))
    const sleeve = merge([
      ...[0.125, -0.125].map((z) => rod(along(0.4, z), along(1.03, z), 0.031)),
      box([0.13, 0.045, 0.33], along(0.98, 0), [0, 0, 0.39]), box([0.13, 0.05, 0.33], along(0.76, 0), [0, 0, 0.39]),
      tube([[0.42, 1.44, 0.42], [0.5, 1.45, 0.27], [0.585, 1.4, 0.1], [0.585, 1.4, -0.1], [0.5, 1.45, -0.27], [0.42, 1.44, -0.42]], 0.015, 64),
      rod([0.6, 1.3, 0.05], [0.585, 1.41, 0.05], 0.022), rod([0.6, 1.3, -0.05], [0.585, 1.41, -0.05], 0.022),
      plate(soften([[-0.085, -0.05], [0.085, -0.05], [0.085, 0.05], [-0.085, 0.05]], 0.02), 0.012, 0.006).rotateY(Math.PI / 2).rotateZ(0.75).translate(0.655, 1.45, 0),
      // pedaleiras
      rod([-0.36, 0.56, 0.17], [-0.36, 0.56, 0.31], 0.015), rod([-0.36, 0.56, -0.17], [-0.36, 0.56, -0.31], 0.015),
    ])
    const grips = merge([1, -1].flatMap((s) => [
      rod([0.5, 1.45, s * 0.27], [0.42, 1.44, s * 0.43], 0.024),
      rod([0.55, 1.445, s * 0.24], [0.52, 1.42, s * 0.42], 0.007),
      rod([0.51, 1.45, s * 0.25], [0.45, 1.6, s * 0.34], 0.007),
      pod(0.43, 0.46, () => ({ y: 1.62, w: 0.062, h: 0.034, n: 2.4 }), 10, 20).translate(0, 0, s * 0.37),
    ]))
    // arco de para-lama; phi = π é o topo da roda e cresce para trás
    const fender = (phi: number, len: number, r: number, w: number) => {
      const pts = Array.from({ length: 13 }, (_, i) => {
        const k = i / 6 - 1
        return new THREE.Vector2(r - k * k * 0.035, k * w)
      })
      const l = new THREE.LatheGeometry(pts, 40, phi, len)
      return l.rotateX(Math.PI / 2)
    }
    const front = fender(Math.PI - 0.45, 1.75, MOTO_WHEEL + 0.03, 0.085).translate(ax[0], ax[1], 0)
    const rear = fender(Math.PI - 1.15, 1.2, MOTO_WHEEL + 0.03, 0.095).translate(-0.95, MOTO_WHEEL, 0)

    // tampa da bateria com aletas; some no raio-x
    const caseShape: P2[] = [[-0.3, 0.42], [0.3, 0.42], [0.42, 0.54], [0.42, 0.92], [0.05, 0.9], [-0.22, 0.76], [-0.34, 0.56]]
    const shell: THREE.BufferGeometry[] = [plate(soften(caseShape, 0.07), 0.25, 0.025)]
    for (let i = 0; i < 7; i++) shell.push(box([0.6 - i * 0.012, 0.012, 0.325], [0.07 + i * 0.01, 0.48 + i * 0.045, 0]))
    // amortecedor: haste e mola
    const spring = Array.from({ length: 97 }, (_, i): P3 => {
      const a = (i / 96) * Math.PI * 14
      return [Math.cos(a) * 0.042, (i / 96) * 0.24, Math.sin(a) * 0.042]
    })
    const shock = merge([tube(spring, 0.0085, 200), rod([0, -0.05, 0], [0, 0.3, 0], 0.014)]).rotateZ(-0.75).translate(-0.62, 0.66, 0)
    const lamp = pod(0.6, 0.77, (t) => ({ y: 1.24, w: 0.055 + t * 0.055, h: 0.05 + t * 0.05, n: 2.6 }), 24, 32)
    // suporte de placa e piscas
    const plateHolder = merge([
      box([0.012, 0.13, 0.17], [-1.13, 0.93, 0], [0, 0, -0.3]),
      rod([-0.94, 1.12, 0], [-1.12, 1.0, 0], 0.014),
      rod([-1.05, 1.06, -0.13], [-1.05, 1.06, 0.13], 0.008), rod([0.64, 1.16, -0.2], [0.64, 1.16, 0.2], 0.009),
    ])
    const signals = merge([[-1.05, 1.06, 0.14], [0.64, 1.16, 0.21]].flatMap(([x, y, z]) =>
      [1, -1].map((s) => new THREE.SphereGeometry(0.022, 14, 10).scale(1.5, 0.8, 1).translate(x, y, z * s)),
    ))
    const cable = tube([[-0.24, 0.62, 0.05], [-0.45, 0.72, 0.09], [-0.65, 0.6, 0.12], [-0.92, 0.46, 0.115]], 0.012, 40)
    const hub: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.17, 0.17, 0.17, 40)]
    for (let i = 0; i < 7; i++) hub.push(new THREE.CylinderGeometry(0.19, 0.19, 0.008, 40).translate(0, (i / 6 - 0.5) * 0.15, 0))
    return { tank, tail, saddle, frame, swing, stanchion, sleeve, grips, fenders: merge([front, rear]), shell: merge(shell), plateHolder, signals, shock, lamp, cable, hub: merge(hub).rotateX(Math.PI / 2) }
  }, [])
  return (
    <group scale={1.62}>
      <mesh geometry={g.tank} material={paint} />
      <mesh geometry={g.tail} material={paint} />
      <mesh geometry={g.saddle} material={seat} />
      <mesh geometry={g.shell} material={cover} />
      <mesh geometry={g.frame} material={ALLOY_DARK} />
      <mesh geometry={g.swing} material={ALLOY} />
      <mesh geometry={g.stanchion} material={ALLOY} />
      <mesh geometry={g.sleeve} material={TRIM} />
      <mesh geometry={g.grips} material={TRIM} />
      <mesh geometry={g.fenders} material={TRIM} />
      <mesh geometry={g.shock} material={ALLOY} />
      <mesh geometry={g.lamp} material={TRIM} />
      <mesh geometry={g.plateHolder} material={TRIM} />
      <mesh geometry={g.signals} material={LED_AMBER} />
      <mesh geometry={g.cable} material={HV} />
      <Wheel r={MOTO_WHEEL} w={0.14} position={[0.95, MOTO_WHEEL, 0]} style="moto" />
      <Wheel r={MOTO_WHEEL} w={0.185} position={[-0.95, MOTO_WHEEL, 0]} style="moto" />
      <mesh geometry={g.hub} material={ALLOY} position={[-0.95, MOTO_WHEEL, 0]} />
      {/* farol: anel de LED e projetor; lanterna na ponta da rabeta */}
      <mesh position={[0.772, 1.24, 0]} rotation={[0, Math.PI / 2, 0]} material={LED_WHITE}>
        <torusGeometry args={[0.068, 0.008, 10, 48]} />
      </mesh>
      <mesh position={[0.768, 1.24, 0]} rotation={[0, Math.PI / 2, 0]} material={LED_WHITE}>
        <circleGeometry args={[0.026, 24]} />
      </mesh>
      <mesh position={[-1.0, 1.172, 0]} material={LED_RED}>
        <boxGeometry args={[0.03, 0.018, 0.07]} />
      </mesh>
      {[1, -1].map((s) => (
        <BatteryPack
          key={s} size={[0.62, 0.36, 0.12]} modules={[2, 1]} cells={[6, 7]} cellsTouch={[4, 5]} state={state} bms={false}
          position={[0.07, 0.68, s * 0.01]} rotation={[(s * Math.PI) / 2, 0, 0]}
        />
      ))}
    </group>
  )
}

/** Câmera: aproxima da bateria conforme o raio-x avança; o mouse dá um leve parallax. */
const SHOTS: Record<'car' | 'moto', { far: P3; near: P3; look: P3; lookNear: P3 }> = {
  car: { far: [5.05, 1.95, 7.5], near: [3.4, 5.6, 5.4], look: [0, 0.62, 0], lookNear: [0, 0.4, 0] },
  moto: { far: [3.6, 1.9, 8.3], near: [1.9, 1.8, 7.7], look: [0.05, 1.22, 0], lookNear: [0.05, 1.2, 0] },
}

function VehicleRig() {
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const v3 = () => new THREE.Vector3()
  const [look, goal, focus, a, b] = useMemo(() => [v3(), v3(), v3(), v3(), v3()], [])

  useFrame((_, dt) => {
    const c = cam.current
    if (!c) return
    const v = motion.vehicles
    const kind = v.mix > 0.5 ? 'moto' : 'car'
    const shot = SHOTS[kind]
    const x = v[kind].xray
    goal.copy(a.set(...shot.far)).lerp(b.set(...shot.near), x)
    goal.x += motion.mouse.x * 0.6
    goal.y += -motion.mouse.y * 0.4
    focus.copy(a.set(...shot.look)).lerp(b.set(...shot.lookNear), x)
    const k = 1 - Math.exp(-4 * dt)
    c.position.lerp(goal, k)
    look.lerp(focus, k)
    c.lookAt(look)
  })
  return <PerspectiveCamera ref={cam} makeDefault position={[5.05, 1.95, 7.5]} fov={34} zoom={isCoarsePointer() ? 1.2 : 1} near={1} far={60} />
}

const CAR_FOOTPRINT: Footprint = {
  body: [4.7, 1.86],
  tires: [AXLE, -AXLE].flatMap((x) => [0.815, -0.815].map((z): [number, number, number, number] => [x, z, 0.36, 0.24])),
}
const MOTO_FOOTPRINT: Footprint = { body: [3.1, 0.5], tires: [[1.54, 0, 0.42, 0.2], [-1.54, 0, 0.42, 0.26]], density: 0.5 }

function Lineup() {
  const car = useRef<THREE.Group>(null)
  const moto = useRef<THREE.Group>(null)
  /** ângulo de cada veículo na cena, sem o giro do arraste */
  const base = useRef({ car: 0, moto: 0 })
  useFrame((_, dt) => {
    const m = motion.vehicles.mix
    const t = motion.idleTime
    const yaw = stepSpin(drag.vehicles, dt)
    const b = base.current
    if (car.current) {
      car.current.position.x = -m * 9
      car.current.visible = m < 0.99
      b.car = damp(b.car, -0.25 + Math.sin(t * 0.3) * 0.08, 3, dt)
      car.current.rotation.y = b.car + yaw
    }
    if (moto.current) {
      moto.current.position.x = (1 - m) * 9
      moto.current.visible = m > 0.01
      b.moto = damp(b.moto, -0.15 + Math.sin(t * 0.3) * 0.06, 3, dt)
      moto.current.rotation.y = b.moto + yaw
    }
  })
  return (
    <>
      <group ref={car}>
        <Car />
        <StudioFloor size={11} {...CAR_FOOTPRINT} state={motion.vehicles.car} />
      </group>
      <group ref={moto}>
        <Moto />
        <StudioFloor size={9} {...MOTO_FOOTPRINT} state={motion.vehicles.moto} />
      </group>
    </>
  )
}

export function VehicleView({ className }: { className?: string }) {
  return (
    <View className={className}>
      <VehicleRig />
      <Studio />
      <Lineup />
    </View>
  )
}
