import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, PerspectiveCamera, RoundedBox, View } from '@react-three/drei'
import * as THREE from 'three'
import { motion } from '../lib/motion'

const VOLT = new THREE.Color('#3df5a0')
const CELL_OFF = new THREE.Color('#183a2e')
const damp = THREE.MathUtils.damp
export type XrayState = { xray: number; charge: number }

/**
 * Materiais da carroceria: ficam transparentes e esverdeados no modo raio-x,
 * deixando a bateria à mostra.
 */
export function useShellMaterials(state: XrayState, colors: string[]) {
  const mats = useMemo(
    () =>
      colors.map(
        (c) =>
          new THREE.MeshPhysicalMaterial({
            color: c,
            roughness: 0.32,
            metalness: 0.55,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.3,
            transparent: true,
            emissive: VOLT,
            emissiveIntensity: 0,
          }),
      ),
    [colors],
  )
  const base = useMemo(() => colors.map((c) => new THREE.Color(c)), [colors])
  useFrame(() => {
    const x = state.xray
    mats.forEach((m, i) => {
      m.opacity = 1 - x * 0.88
      m.depthWrite = x < 0.5
      m.emissiveIntensity = x * 0.25
      m.color.copy(base[i]).lerp(VOLT, x * 0.35)
    })
  })
  return mats
}

/** Células da bateria: acendem em sequência conforme a carga sobe. */
export function BatteryCells({
  cols, rows, cell, gap, state, plane = 'xz',
}: { cols: number; rows: number; cell: [number, number, number]; gap: number; state: XrayState; plane?: 'xz' | 'xy' }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const count = cols * rows
  const tmp = useMemo(() => new THREE.Color(), [])

  // posiciona as instâncias uma vez
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < rows; r++) {
        const a = (c - (cols - 1) / 2) * (cell[0] + gap)
        const b = (r - (rows - 1) / 2) * ((plane === 'xz' ? cell[2] : cell[1]) + gap)
        m.makeTranslation(a, plane === 'xy' ? b : 0, plane === 'xz' ? b : 0)
        mesh.setMatrixAt(c * rows + r, m)
      }
    mesh.instanceMatrix.needsUpdate = true
  }, [cols, rows, cell, gap, plane])

  useFrame(() => {
    const mesh = ref.current
    if (!mesh) return
    const lit = state.charge * count
    const pulse = 0.75 + Math.sin(motion.idleTime * 4) * 0.25
    for (let i = 0; i < count; i++) {
      const k = THREE.MathUtils.clamp(lit - i, 0, 1)
      // a célula que está "enchendo" agora pulsa
      const front = k > 0 && k < 1 ? pulse : 1
      tmp.copy(CELL_OFF).lerp(VOLT, k * front)
      mesh.setColorAt(i, tmp)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <boxGeometry args={cell} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

/** Cabo de alta tensão e motor: aparecem em laranja no raio-x. */
export function useHvMaterial(state: XrayState) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ff8a4c', emissive: '#ff8a4c', emissiveIntensity: 0, transparent: true }), [])
  useFrame(() => {
    mat.opacity = 0.25 + state.xray * 0.75
    mat.emissiveIntensity = state.xray * 1.4
  })
  return mat
}

const RUBBER = new THREE.MeshStandardMaterial({ color: '#111413', roughness: 0.88 })
const ALLOY = new THREE.MeshStandardMaterial({ color: '#c3ccc8', metalness: 1, roughness: 0.22 })
const ALLOY_DARK = new THREE.MeshStandardMaterial({ color: '#2b3230', metalness: 0.9, roughness: 0.35 })
const DISC = new THREE.MeshStandardMaterial({ color: '#7d8682', metalness: 1, roughness: 0.45 })

/** Pneu com ombro arredondado, feito por revolução de um perfil. */
function tireGeometry(r: number, w: number) {
  const ri = r * 0.66
  const pts = [
    [ri, -w / 2], [r * 0.9, -w / 2], [r * 0.975, -w * 0.43], [r, -w * 0.25],
    [r, w * 0.25], [r * 0.975, w * 0.43], [r * 0.9, w / 2], [ri, w / 2],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  return new THREE.LatheGeometry(pts, 48)
}

/**
 * Roda completa: pneu, aro de liga com cinco raios, disco de freio e pinça.
 * A face externa aponta para fora do veículo (decidido pelo lado em z).
 */
export function Wheel({
  r, w, position, spokes = 5, both = false,
}: { r: number; w: number; position: [number, number, number]; spokes?: number; both?: boolean }) {
  const tire = useMemo(() => tireGeometry(r, w), [r, w])
  const sides = both ? [1, -1] : [position[2] >= 0 ? 1 : -1]
  const ri = r * 0.66
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      <mesh geometry={tire} material={RUBBER} />
      {sides.map((side) => {
        const face = side * (w / 2 - 0.03)
        return (
          <group key={side}>
            {/* fundo do aro */}
            <mesh position={[0, face - side * 0.05, 0]} material={ALLOY_DARK}>
              <cylinderGeometry args={[ri, ri, 0.04, 40]} />
            </mesh>
            {/* disco de freio e pinça */}
            <mesh position={[0, face - side * 0.04, 0]} material={DISC}>
              <cylinderGeometry args={[ri * 0.78, ri * 0.78, 0.02, 40]} />
            </mesh>
            <mesh position={[ri * 0.55, face - side * 0.015, ri * 0.3]} rotation={[0, 0.5, 0]} material={ALLOY_DARK}>
              <boxGeometry args={[ri * 0.28, 0.05, ri * 0.45]} />
            </mesh>
            {/* raios e cubo */}
            {Array.from({ length: spokes }, (_, i) => (
              <mesh key={i} position={[0, face, 0]} rotation={[0, (i / spokes) * Math.PI * 2, 0]} material={ALLOY}>
                <boxGeometry args={[ri * 0.2, 0.035, ri * 1.9]} />
              </mesh>
            ))}
            <mesh position={[0, face + side * 0.005, 0]} material={ALLOY}>
              <cylinderGeometry args={[ri * 0.2, ri * 0.22, 0.05, 24]} />
            </mesh>
            {/* borda polida do aro */}
            <mesh position={[0, face, 0]} rotation={[Math.PI / 2, 0, 0]} material={ALLOY}>
              <torusGeometry args={[ri * 0.97, 0.018, 8, 48]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function extrude(points: [number, number][], depth: number) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4 })
  g.translate(0, 0, -depth / 2)
  return g
}

/** Perfil lateral extrudado com bordas arredondadas (bevel), centrado em z. */
function profile(draw: (s: THREE.Shape) => void, depth: number, bevel = 0.12) {
  const shape = new THREE.Shape()
  draw(shape)
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 24 })
  g.translate(0, 0, -depth / 2)
  g.computeVertexNormals()
  return g
}

export const TRIM = new THREE.MeshStandardMaterial({ color: '#0c0f0e', roughness: 0.55, metalness: 0.2 })
export const CHROME = new THREE.MeshStandardMaterial({ color: '#d7dedb', metalness: 1, roughness: 0.15 })

/** Sedã elétrico genérico: bateria plana no assoalho, motor no eixo traseiro. */
function Car() {
  const state = motion.vehicles.car
  const [paint, glass] = useShellMaterials(state, useMemo(() => ['#d9e2dd', '#0a1210'], []))
  const hv = useHvMaterial(state)
  const WR = 0.47 // raio da caixa de roda
  // carroceria até a linha de cintura, com capô, porta-malas e caixas de roda
  const body = useMemo(
    () =>
      profile((p) => {
        p.moveTo(-2.2, 0.32)
        p.lineTo(-1.45 - WR, 0.32)
        p.absarc(-1.45, 0.4, WR, Math.PI, 0, true)
        p.lineTo(1.45 - WR, 0.32)
        p.absarc(1.45, 0.4, WR, Math.PI, 0, true)
        p.lineTo(2.12, 0.32)
        p.quadraticCurveTo(2.32, 0.36, 2.3, 0.62)
        p.quadraticCurveTo(2.28, 0.84, 1.9, 0.9)
        p.quadraticCurveTo(1.3, 0.98, 0.95, 1.0)
        p.lineTo(-1.75, 1.02)
        p.quadraticCurveTo(-2.15, 1.0, -2.25, 0.86)
        p.quadraticCurveTo(-2.32, 0.6, -2.2, 0.32)
      }, 1.62, 0.14),
    [],
  )
  // estufa de vidro (cabine), mais estreita que a carroceria
  const cabin = useMemo(
    () =>
      profile((p) => {
        p.moveTo(1.0, 0.98)
        p.quadraticCurveTo(0.45, 1.25, 0.12, 1.42)
        p.quadraticCurveTo(-0.4, 1.5, -0.95, 1.45)
        p.quadraticCurveTo(-1.5, 1.3, -1.8, 1.0)
        p.closePath()
      }, 1.32, 0.1),
    [],
  )
  // teto na cor da carroceria, sobre a estufa
  const roof = useMemo(
    () =>
      profile((p) => {
        p.moveTo(0.1, 1.41)
        p.quadraticCurveTo(-0.4, 1.5, -0.98, 1.44)
        p.lineTo(-0.9, 1.4)
        p.quadraticCurveTo(-0.4, 1.46, 0.12, 1.38)
        p.closePath()
      }, 1.3, 0.11),
    [],
  )
  return (
    <group>
      <mesh geometry={body} material={paint} />
      <mesh geometry={cabin} material={glass} />
      <mesh geometry={roof} material={paint} />
      {/* coluna B e soleira escura */}
      {[1, -1].map((z) => (
        <group key={z}>
          <mesh position={[-0.38, 1.2, z * 0.77]} rotation={[0, 0, -0.08]} material={paint}>
            <boxGeometry args={[0.1, 0.46, 0.04]} />
          </mesh>
          <mesh position={[0, 0.36, z * 0.96]} material={TRIM}>
            <boxGeometry args={[2.0, 0.1, 0.05]} />
          </mesh>
          {/* vinco da porta e maçanetas embutidas */}
          {[0.95, -0.38, -1.4].map((x) => (
            <mesh key={x} position={[x, 0.68, z * 0.957]} material={TRIM}>
              <boxGeometry args={[0.012, 0.6, 0.01]} />
            </mesh>
          ))}
          {[0.45, -0.75].map((x) => (
            <mesh key={x} position={[x, 0.9, z * 0.957]} material={CHROME}>
              <boxGeometry args={[0.22, 0.025, 0.012]} />
            </mesh>
          ))}
          {/* retrovisor */}
          <mesh position={[0.85, 1.05, z * 1.04]} material={paint}>
            <boxGeometry args={[0.2, 0.11, 0.14]} />
          </mesh>
        </group>
      ))}
      {/* barra de LED dianteira e lanterna traseira contínua */}
      <mesh position={[2.27, 0.78, 0]}>
        <boxGeometry args={[0.05, 0.035, 1.55]} />
        <meshBasicMaterial color="#f2fff9" toneMapped={false} />
      </mesh>
      <mesh position={[-2.28, 0.84, 0]}>
        <boxGeometry args={[0.05, 0.05, 1.6]} />
        <meshBasicMaterial color="#ff2e44" toneMapped={false} />
      </mesh>
      {/* para-choques com acabamento escuro */}
      <mesh position={[2.2, 0.42, 0]} material={TRIM}>
        <boxGeometry args={[0.2, 0.14, 1.7]} />
      </mesh>
      <mesh position={[-2.2, 0.42, 0]} material={TRIM}>
        <boxGeometry args={[0.2, 0.14, 1.7]} />
      </mesh>
      {[[1.45, 0.86], [1.45, -0.86], [-1.45, 0.86], [-1.45, -0.86]].map(([x, z]) => (
        <Wheel key={`${x}${z}`} r={0.4} w={0.27} position={[x, 0.4, z]} />
      ))}
      {/* pack de bateria no assoalho */}
      <mesh position={[0.0, 0.36, 0]}>
        <boxGeometry args={[2.3, 0.12, 1.4]} />
        <meshStandardMaterial color="#20302a" metalness={0.7} roughness={0.4} />
      </mesh>
      <group position={[0.0, 0.44, 0]}>
        <BatteryCells cols={11} rows={5} cell={[0.16, 0.05, 0.22]} gap={0.035} state={state} />
      </group>
      {/* motor traseiro + cabo HV */}
      <mesh position={[-1.45, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]} material={hv}>
        <cylinderGeometry args={[0.17, 0.17, 0.5, 24]} />
      </mesh>
    </group>
  )
}

/** Moto elétrica genérica: bateria no quadro, motor no cubo da roda traseira. */
function Moto() {
  const state = motion.vehicles.moto
  const [body, seat] = useShellMaterials(state, useMemo(() => ['#1f2a26', '#0a0d0c'], []))
  const hv = useHvMaterial(state)
  const frame = useMemo(
    () => extrude([[-0.75, 0.72], [-0.95, 1.18], [-0.25, 1.2], [0.2, 1.38], [0.7, 1.25], [0.6, 0.78], [0.05, 0.6]], 0.34),
    [],
  )
  return (
    <group scale={1.55}>
      <mesh geometry={frame} material={body} />
      <RoundedBox args={[0.85, 0.1, 0.34]} radius={0.04} position={[-0.5, 1.27, 0]} material={seat} />
      {[0.98, -0.95].map((x) => (
        <Wheel key={x} r={0.5} w={0.17} position={[x, 0.5, 0]} spokes={3} both />
      ))}
      {/* garfo duplo, para-lamas, guidão e farol */}
      {[0.09, -0.09].map((z) => (
        <mesh key={z} position={[0.86, 0.95, z]} rotation={[0, 0, 0.36]} material={CHROME}>
          <cylinderGeometry args={[0.03, 0.03, 1.0, 12]} />
        </mesh>
      ))}
      <mesh position={[0.98, 0.5, 0]} rotation={[0, 0, 0]} material={TRIM}>
        <torusGeometry args={[0.56, 0.05, 8, 24, Math.PI * 0.55]} />
      </mesh>
      <mesh position={[-0.95, 0.5, 0]} rotation={[0, 0, Math.PI * 0.35]} material={TRIM}>
        <torusGeometry args={[0.56, 0.05, 8, 24, Math.PI * 0.5]} />
      </mesh>
      <mesh position={[0.79, 1.3, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.07, 0.015, 8, 32]} />
        <meshBasicMaterial color="#f2fff9" toneMapped={false} />
      </mesh>
      <mesh position={[0.66, 1.46, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.7, 12]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[0.8, 1.3, 0]}>
        <sphereGeometry args={[0.05, 16, 16]} />
        <meshBasicMaterial color="#e8fff4" toneMapped={false} />
      </mesh>
      {/* balança traseira */}
      <mesh position={[-0.47, 0.6, 0.12]} rotation={[0, 0, 0.12]}>
        <boxGeometry args={[0.95, 0.07, 0.05]} />
        <meshStandardMaterial color="#59645f" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* bateria no quadro */}
      <mesh position={[-0.05, 0.95, 0]}>
        <boxGeometry args={[0.7, 0.36, 0.26]} />
        <meshStandardMaterial color="#20302a" metalness={0.7} roughness={0.4} />
      </mesh>
      {[0.135, -0.135].map((z) => (
        <group key={z} position={[-0.05, 0.95, z]}>
          <BatteryCells cols={5} rows={3} cell={[0.11, 0.09, 0.02]} gap={0.02} state={state} plane="xy" />
        </group>
      ))}
      {/* motor no cubo traseiro */}
      <mesh position={[-0.95, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]} material={hv}>
        <cylinderGeometry args={[0.15, 0.15, 0.14, 24]} />
      </mesh>
    </group>
  )
}

/** Câmera: aproxima da bateria conforme o raio-x avança; o mouse dá um leve parallax. */
type V3 = [number, number, number]
const SHOTS: Record<'car' | 'moto', { far: V3; near: V3; look: V3; lookNear: V3 }> = {
  car: { far: [6.5, 3.6, 9.5], near: [3.8, 7, 6.2], look: [0, 0.8, 0], lookNear: [0, 0.4, 0] },
  moto: { far: [3.4, 2.8, 10.5], near: [1.6, 2.3, 8.8], look: [0.2, 1.3, 0], lookNear: [0.25, 1.4, 0] },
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
  return <PerspectiveCamera ref={cam} makeDefault position={[6.5, 3.6, 9.5]} fov={34} />
}

function Lineup() {
  const car = useRef<THREE.Group>(null)
  const moto = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    const m = motion.vehicles.mix
    const t = motion.idleTime
    if (car.current) {
      car.current.position.x = -m * 9
      car.current.visible = m < 0.99
      car.current.rotation.y = damp(car.current.rotation.y, -0.25 + Math.sin(t * 0.3) * 0.08, 3, dt)
    }
    if (moto.current) {
      moto.current.position.x = (1 - m) * 9
      moto.current.visible = m > 0.01
      moto.current.rotation.y = damp(moto.current.rotation.y, -0.15 + Math.sin(t * 0.3) * 0.06, 3, dt)
    }
  })
  return (
    <>
      <group ref={car}>
        <Car />
        <ContactShadows position={[0, 0.005, 0]} opacity={0.65} scale={7} blur={2} far={2} resolution={256} frames={1} />
      </group>
      <group ref={moto}>
        <Moto />
        <ContactShadows position={[0, 0.005, 0]} opacity={0.6} scale={5} blur={2} far={2.5} resolution={256} frames={1} />
      </group>
      {/* piso com brilho */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <circleGeometry args={[3.6, 64]} />
        <meshBasicMaterial color="#3df5a0" transparent opacity={0.06} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[3.55, 3.6, 96]} />
        <meshBasicMaterial color="#3df5a0" transparent opacity={0.35} toneMapped={false} />
      </mesh>
    </>
  )
}

export function VehicleView({ className }: { className?: string }) {
  return (
    <View className={className}>
      <VehicleRig />
      <ambientLight intensity={0.18} />
      <directionalLight position={[4, 7, 5]} intensity={1.7} color="#fff6ec" />
      <directionalLight position={[-6, 3, -5]} intensity={1} color="#cfe6ff" />
      {/* softboxes de estúdio: o reflexo longo na lataria vem do painel de cima */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3.5} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[12, 3, 1]} />
        <Lightformer form="rect" intensity={1.8} position={[-7, 1.5, 0]} rotation-y={Math.PI / 2} scale={[1, 8, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[7, 1.5, 0]} rotation-y={-Math.PI / 2} scale={[1, 8, 1]} />
        <Lightformer form="rect" intensity={0.7} position={[0, 1, 8]} scale={[10, 3, 1]} />
        <Lightformer form="ring" intensity={1.4} color="#3df5a0" position={[-6, -1, -4]} scale={4} />
      </Environment>
      <Lineup />
    </View>
  )
}
