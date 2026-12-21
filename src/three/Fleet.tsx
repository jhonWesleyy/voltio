import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, PerspectiveCamera, RoundedBox, View } from '@react-three/drei'
import * as THREE from 'three'
import { motion } from '../lib/motion'
import { BatteryCells, CHROME, TRIM, useHvMaterial, useShellMaterials, Wheel } from './Vehicles'

/**
 * Frota pesada modelada com primitivas, em metros (frente para +x).
 * Os três veículos ficam lado a lado no eixo x, a SPACING de distância;
 * a câmera acompanha motion.fleet.pos.
 */
const SPACING = 40
export const FLEET_KINDS = ['van', 'bus', 'truck'] as const
export type FleetKind = (typeof FLEET_KINDS)[number]

/** Detalhes que se repetem: faróis e lanternas. */
function Lights({ front, back, y, w }: { front: number; back: number; y: number; w: number }) {
  return (
    <>
      <mesh position={[front, y, 0]}>
        <boxGeometry args={[0.04, 0.12, w]} />
        <meshBasicMaterial color="#e8fff4" toneMapped={false} />
      </mesh>
      <mesh position={[back, y, 0]}>
        <boxGeometry args={[0.04, 0.1, w]} />
        <meshBasicMaterial color="#ff3b4a" toneMapped={false} />
      </mesh>
    </>
  )
}

/** Retrovisor externo com haste. */
function Mirror({ x, y, z, big = false }: { x: number; y: number; z: number; big?: boolean }) {
  const s = Math.sign(z)
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0, -s * 0.08]} material={TRIM}>
        <boxGeometry args={[0.04, 0.04, 0.18]} />
      </mesh>
      <mesh position={[0, big ? -0.1 : 0, s * 0.04]} material={TRIM}>
        <boxGeometry args={[0.08, big ? 0.45 : 0.18, big ? 0.2 : 0.22]} />
      </mesh>
    </group>
  )
}

/** Vinco de painel (porta, tampa) na lateral, em z. */
function Seam({ x, y, z, h, w = 0.012 }: { x: number; y: number; z: number; h: number; w?: number }) {
  return (
    <mesh position={[x, y, z]} material={TRIM}>
      <boxGeometry args={[w, h, 0.01]} />
    </mesh>
  )
}

/** Van de entrega: bateria no assoalho, como no carro, motor no eixo dianteiro. */
function Van() {
  const state = motion.fleet.van
  const [paint, glass] = useShellMaterials(state, useMemo(() => ['#e4e9e7', '#0b1512'], []))
  const hv = useHvMaterial(state)
  return (
    <group>
      {/* baú e cabine */}
      <RoundedBox args={[4.3, 2.15, 2.0]} radius={0.14} smoothness={4} position={[-0.55, 1.6, 0]} material={paint} />
      <RoundedBox args={[1.3, 1.45, 1.96]} radius={0.22} smoothness={4} position={[2.1, 1.22, 0]} material={paint} />
      <mesh position={[2.62, 1.62, 0]} rotation={[0, 0, 0.45]} material={glass}>
        <boxGeometry args={[0.05, 0.7, 1.8]} />
      </mesh>
      {/* faixa da marca no baú */}
      <mesh position={[-0.55, 1.05, 1.005]}>
        <planeGeometry args={[4.1, 0.08]} />
        <meshBasicMaterial color="#3df5a0" toneMapped={false} />
      </mesh>
      <Lights front={2.76} back={-2.71} y={1.0} w={1.7} />
      {[1, -1].map((z) => (
        <group key={z}>
          {/* janela lateral da cabine, porta corrediça e vinco da porta do motorista */}
          <mesh position={[2.05, 1.62, z * 0.985]} material={glass}>
            <boxGeometry args={[0.85, 0.48, 0.02]} />
          </mesh>
          <Seam x={1.45} y={1.2} z={z * 1.005} h={1.4} />
          <Seam x={0.1} y={1.45} z={z * 1.005} h={1.7} />
          <Seam x={-1.2} y={1.45} z={z * 1.005} h={1.7} />
          <Mirror x={2.35} y={1.55} z={z * 1.12} />
        </group>
      ))}
      <mesh position={[2.72, 0.55, 0]} material={TRIM}>
        <boxGeometry args={[0.16, 0.25, 1.9]} />
      </mesh>
      <mesh position={[-2.7, 0.55, 0]} material={TRIM}>
        <boxGeometry args={[0.12, 0.22, 1.9]} />
      </mesh>
      <Seam x={-2.71} y={1.6} z={0} h={1.9} />
      {[[1.85, 0.95], [1.85, -0.95], [-1.75, 0.95], [-1.75, -0.95]].map(([x, z]) => (
        <Wheel key={`${x}${z}`} r={0.38} w={0.26} position={[x, 0.38, z]} />
      ))}
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[3.1, 0.16, 1.6]} />
        <meshStandardMaterial color="#20302a" metalness={0.7} roughness={0.4} />
      </mesh>
      <group position={[0, 0.6, 0]}>
        <BatteryCells cols={14} rows={5} cell={[0.17, 0.05, 0.26]} gap={0.04} state={state} />
      </group>
      <mesh position={[1.85, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} material={hv}>
        <cylinderGeometry args={[0.18, 0.18, 0.5, 24]} />
      </mesh>
    </group>
  )
}

/** Ônibus urbano de 12 m: baterias no teto e na traseira, pantógrafo para recarga rápida. */
function Bus() {
  const state = motion.fleet.bus
  const [paint, glass] = useShellMaterials(state, useMemo(() => ['#d9e2dd', '#0b1512'], []))
  const hv = useHvMaterial(state)
  return (
    <group>
      <RoundedBox args={[12, 2.75, 2.5]} radius={0.22} smoothness={4} position={[0, 1.72, 0]} material={paint} />
      {/* faixa de janelas e para-brisa */}
      <mesh position={[-0.2, 2.15, 0]} material={glass}>
        <boxGeometry args={[11.0, 1.05, 2.52]} />
      </mesh>
      <mesh position={[5.98, 1.85, 0]} material={glass}>
        <boxGeometry args={[0.06, 1.7, 2.2]} />
      </mesh>
      <mesh position={[0, 0.62, 1.255]}>
        <planeGeometry args={[11.6, 0.1]} />
        <meshBasicMaterial color="#3df5a0" toneMapped={false} />
      </mesh>
      <Lights front={6.01} back={-6.01} y={0.85} w={2.1} />
      {/* letreiro de destino em LED */}
      <mesh position={[6.0, 2.85, 0]}>
        <boxGeometry args={[0.04, 0.28, 1.7]} />
        <meshBasicMaterial color="#ffb547" toneMapped={false} />
      </mesh>
      {[1, -1].map((z) => (
        <group key={z}>
          <Mirror x={6.05} y={2.55} z={z * 1.3} big />
          {/* colunas entre as janelas */}
          {[-4.6, -2.8, -1.0, 0.8, 2.6, 4.4].map((x) => (
            <mesh key={x} position={[x, 2.15, z * 1.262]} material={TRIM}>
              <boxGeometry args={[0.1, 1.05, 0.01]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* portas de passageiros (lado direito): vidro do chão até o teto */}
      {[5.1, 0.0].map((x) => (
        <group key={x}>
          <mesh position={[x, 1.55, 1.265]} material={glass}>
            <boxGeometry args={[1.15, 2.3, 0.02]} />
          </mesh>
          <Seam x={x} y={1.55} z={1.28} h={2.3} />
        </group>
      ))}
      <mesh position={[5.95, 0.5, 0]} material={TRIM}>
        <boxGeometry args={[0.2, 0.35, 2.4]} />
      </mesh>
      <mesh position={[-5.95, 0.5, 0]} material={TRIM}>
        <boxGeometry args={[0.2, 0.35, 2.4]} />
      </mesh>
      {[[4.0, 1.1], [4.0, -1.1], [-2.6, 1.1], [-2.6, -1.1]].map(([x, z]) => (
        <Wheel key={`${x}${z}`} r={0.5} w={0.32} position={[x, 0.5, z]} />
      ))}
      {/* packs no teto */}
      {[-3.2, 0, 3.2].map((x) => (
        <group key={x}>
          <RoundedBox args={[2.6, 0.32, 2.0]} radius={0.06} position={[x, 3.27, 0]}>
            <meshStandardMaterial color="#20302a" metalness={0.7} roughness={0.4} />
          </RoundedBox>
          <group position={[x, 3.45, 0]}>
            <BatteryCells cols={8} rows={6} cell={[0.26, 0.05, 0.26]} gap={0.05} state={state} />
          </group>
        </group>
      ))}
      {/* pantógrafo (recolhido) no teto dianteiro */}
      <group position={[4.9, 3.25, 0]}>
        <mesh position={[0, 0.18, 0]} rotation={[0, 0, 0.5]}>
          <boxGeometry args={[0.9, 0.05, 0.05]} />
          <meshStandardMaterial color="#b9c4bf" metalness={1} roughness={0.3} />
        </mesh>
        <mesh position={[0.35, 0.4, 0]}>
          <boxGeometry args={[0.08, 0.05, 1.4]} />
          <meshStandardMaterial color="#b9c4bf" metalness={1} roughness={0.3} />
        </mesh>
      </group>
      {/* motor no eixo traseiro */}
      <mesh position={[-2.6, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]} material={hv}>
        <cylinderGeometry args={[0.24, 0.24, 1.2, 24]} />
      </mesh>
    </group>
  )
}

/** Caminhão pesado: baterias nas laterais do chassi, entre os eixos. */
function Truck() {
  const state = motion.fleet.truck
  const [paint, glass, trailer] = useShellMaterials(state, useMemo(() => ['#2a302d', '#0b1512', '#d9e2dd'], []))
  const hv = useHvMaterial(state)
  return (
    <group>
      {/* cabine */}
      <RoundedBox args={[2.2, 2.9, 2.5]} radius={0.2} smoothness={4} position={[4.3, 2.25, 0]} material={paint} />
      <mesh position={[5.41, 2.75, 0]} material={glass}>
        <boxGeometry args={[0.05, 1.0, 2.2]} />
      </mesh>
      {/* baú */}
      <RoundedBox args={[8.2, 3.0, 2.55]} radius={0.08} smoothness={3} position={[-1.15, 2.55, 0]} material={trailer} />
      <mesh position={[-1.15, 1.15, 1.28]}>
        <planeGeometry args={[8, 0.1]} />
        <meshBasicMaterial color="#3df5a0" toneMapped={false} />
      </mesh>
      {/* chassi */}
      <mesh position={[0.3, 0.85, 0]}>
        <boxGeometry args={[10.5, 0.28, 1.0]} />
        <meshStandardMaterial color="#151a18" metalness={0.6} roughness={0.5} />
      </mesh>
      <Lights front={5.43} back={-5.27} y={1.1} w={2.2} />
      {/* grade, para-choque e para-sol da cabine */}
      <mesh position={[5.41, 1.55, 0]} material={TRIM}>
        <boxGeometry args={[0.04, 0.9, 1.6]} />
      </mesh>
      {[1.25, 1.45, 1.65, 1.85].map((y) => (
        <mesh key={y} position={[5.44, y, 0]} material={CHROME}>
          <boxGeometry args={[0.02, 0.04, 1.5]} />
        </mesh>
      ))}
      <mesh position={[5.38, 0.75, 0]} material={TRIM}>
        <boxGeometry args={[0.3, 0.4, 2.5]} />
      </mesh>
      <mesh position={[5.35, 3.35, 0]} rotation={[0, 0, -0.25]} material={paint}>
        <boxGeometry args={[0.35, 0.05, 2.3]} />
      </mesh>
      {[1, -1].map((z) => (
        <group key={z}>
          <mesh position={[4.7, 2.85, z * 1.255]} material={glass}>
            <boxGeometry args={[1.0, 0.75, 0.02]} />
          </mesh>
          <Seam x={3.75} y={2.2} z={z * 1.26} h={2.2} />
          <Mirror x={5.5} y={2.7} z={z * 1.4} big />
          {/* saia lateral do baú e para-lamas traseiro */}
          <mesh position={[-3.35, 1.25, z * 1.2]} material={TRIM}>
            <boxGeometry args={[2.2, 0.12, 0.08]} />
          </mesh>
        </group>
      ))}
      <Seam x={-5.26} y={2.55} z={0} h={2.9} />
      {[4.3, -2.6, -4.1].flatMap((x) => [1.05, -1.05].map((z) => <Wheel key={`${x}${z}`} r={0.52} w={0.4} position={[x, 0.52, z]} />))}
      {/* packs laterais entre os eixos */}
      {[0.82, -0.82].map((z) => (
        <group key={z}>
          <RoundedBox args={[4.4, 0.85, 0.5]} radius={0.06} position={[0.85, 0.95, z]}>
            <meshStandardMaterial color="#20302a" metalness={0.7} roughness={0.4} />
          </RoundedBox>
          <group position={[0.85, 0.95, z + Math.sign(z) * 0.26]}>
            <BatteryCells cols={14} rows={3} cell={[0.24, 0.2, 0.02]} gap={0.05} state={state} plane="xy" />
          </group>
        </group>
      ))}
      {/* eixo elétrico traseiro */}
      <mesh position={[-3.35, 0.52, 0]} rotation={[Math.PI / 2, 0, 0]} material={hv}>
        <cylinderGeometry args={[0.26, 0.26, 1.5, 24]} />
      </mesh>
    </group>
  )
}

type V3 = [number, number, number]
/** Enquadramento de cada veículo, longe (exterior) e perto (raio-x), em coordenadas locais. */
const SHOTS: Record<FleetKind, { far: V3; near: V3; look: V3; lookNear: V3 }> = {
  van: { far: [8, 4, 11.5], near: [6.5, 10, 10.5], look: [0, 1.2, 0], lookNear: [0, 0.6, 0] },
  bus: { far: [14, 6, 19], near: [11, 17, 16], look: [0, 1.7, 0], lookNear: [0, 2.4, 0] },
  truck: { far: [12.5, 5, 17.5], near: [8, 4, 15.5], look: [0, 1.9, 0], lookNear: [0.2, 1.2, 0] },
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
  return <PerspectiveCamera ref={cam} makeDefault position={[7, 3.8, 10]} fov={34} near={0.1} far={200} />
}

export function FleetView({ className }: { className?: string }) {
  return (
    <View className={className}>
      <FleetRig />
      <ambientLight intensity={0.25} />
      <directionalLight position={[6, 10, 8]} intensity={1.7} color="#fff6ec" />
      <directionalLight position={[-8, 4, -6]} intensity={0.9} color="#cfe6ff" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3.5} position={[0, 8, 2]} rotation-x={Math.PI / 2} scale={[24, 4, 1]} />
        <Lightformer form="rect" intensity={1.8} position={[-12, 2, 0]} rotation-y={Math.PI / 2} scale={[1, 10, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[12, 2, 0]} rotation-y={-Math.PI / 2} scale={[1, 10, 1]} />
        <Lightformer form="rect" intensity={0.7} position={[0, 2, 14]} scale={[20, 4, 1]} />
        <Lightformer form="ring" intensity={1.5} color="#3df5a0" position={[8, -2, -5]} scale={5} />
      </Environment>
      {[Van, Bus, Truck].map((V, i) => (
        <group key={i} position={[i * SPACING, 0, 0]} rotation={[0, -0.2, 0]}>
          <V />
          <ContactShadows position={[0, 0.005, 0]} opacity={0.6} scale={16} blur={2.2} far={4} resolution={256} frames={1} />
        </group>
      ))}
    </View>
  )
}
