import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { drag, stepSpin } from '../lib/drag'
import { isCoarsePointer } from '../lib/device'
import { motion } from '../lib/motion'
import { box, merge, plate, rod, roundedRect, soften, tube, type P2, type P3 } from './geometry'
import { ALLOY, ALLOY_DARK, COPPER, HV, TRIM, VOLT } from './materials'
import { getColor, getFinish, getPower, useConfigurator } from '../store/configurator'

export type ChargerMode = 'hero' | 'spin' | 'explode' | 'config'

/**
 * Carregador de parede modelado com primitivas: cada peça é um grupo
 * separado, o que permite a vista explodida sem depender de um .glb.
 * Ordem das peças = ordem dos rótulos em EXPLODED_PARTS.
 */
const EXPLODE_OFFSETS: [number, number, number][] = [
  [0, 0, -2.2], // placa de fixação
  [0, 0, -1.15], // módulo de potência
  [0, 0, 0.15], // carcaça
  [0, 0, 1.0], // painel frontal
  [0, 0.25, 1.7], // display e anel
  [1.5, -0.2, 0.4], // cabo e conector
]

const damp = THREE.MathUtils.damp

export function Charger({ mode }: { mode: ChargerMode }) {
  const root = useRef<THREE.Group>(null)
  /** ângulo da cena, sem o giro do arraste */
  const base = useRef(0)
  const touch = useMemo(isCoarsePointer, [])
  const parts = useRef<(THREE.Group | null)[]>([])
  const shell = useRef<THREE.MeshPhysicalMaterial>(null)
  const ring = useRef<THREE.MeshBasicMaterial>(null)

  const color = useConfigurator((s) => s.color)
  const finish = useConfigurator((s) => s.finish)
  const target = useMemo(() => {
    const f = getFinish(finish)
    return { color: new THREE.Color(getColor(color).hex), roughness: f.roughness, metalness: f.metalness }
  }, [color, finish])

  // materiais que brilham quando a peça está ativa na vista explodida
  const glow = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const setGlow = (i: number) => (m: THREE.MeshStandardMaterial | null) => {
    glow.current[i] = m
  }

  const powerName = useConfigurator((s) => getPower(s.power).name)
  // redesenha a tela quando a fonte da marca termina de carregar
  const [fontsReady, setFontsReady] = useState(false)
  useEffect(() => void document.fonts.ready.then(() => setFontsReady(true)), [])
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- fontsReady força o redesenho
  const screen = useMemo(() => makeScreen(powerName), [powerName, fontsReady])
  useEffect(() => () => screen.dispose(), [screen])

  const g = chargerParts()

  useFrame((_, dt) => {
    const g = root.current
    if (!g) return
    const t = motion.idleTime

    // transição animada de cor e acabamento
    if (shell.current) {
      shell.current.color.lerp(target.color, 1 - Math.exp(-5 * dt))
      shell.current.roughness = damp(shell.current.roughness, target.roughness, 5, dt)
      shell.current.metalness = damp(shell.current.metalness, target.metalness, 5, dt)
    }
    if (ring.current) ring.current.color.copy(VOLT).multiplyScalar(0.86 + Math.sin(t * 2.2) * 0.14)

    let rx = 0
    let ry = 0
    let explode = 0
    if (mode === 'hero') {
      // sem cursor, o carregador balança devagar para mostrar o reflexo no vidro
      ry = -0.45 + (touch ? Math.sin(t * 0.5) * 0.3 : motion.mouse.x * 0.5)
      rx = motion.mouse.y * 0.25
      g.position.y = Math.sin(t * 1.1) * 0.08
    } else if (mode === 'spin') {
      ry = -0.4 + motion.spin * Math.PI * 2
      rx = 0.08
      g.position.y = Math.sin(t * 1.1) * 0.05
    } else if (mode === 'explode') {
      ry = -0.6 - motion.explode * 0.28
      rx = 0.12
      explode = motion.explode
    } else {
      ry = -0.35 + Math.sin(t * 0.4) * 0.08
    }
    base.current = mode === 'spin' ? ry : damp(base.current, ry, 4, dt)
    g.rotation.y = base.current + stepSpin(drag[mode], dt)
    g.rotation.x = damp(g.rotation.x, rx, 4, dt)

    glow.current.forEach((m, i) => {
      if (!m) return
      const on = mode === 'explode' && motion.activePart === i ? 0.55 : 0
      m.emissiveIntensity = damp(m.emissiveIntensity, on, 6, dt)
    })

    parts.current.forEach((p, i) => {
      if (!p) return
      const [x, y, z] = EXPLODE_OFFSETS[i]
      p.position.set(x * explode, y * explode, z * explode)
    })
  })

  const setPart = (i: number) => (el: THREE.Group | null) => {
    parts.current[i] = el
  }
  const green = '#3df5a0'

  return (
    <group ref={root}>
      {/* 0 · placa de fixação */}
      <group ref={setPart(0)}>
        <mesh geometry={g.wallPlate}>
          <meshStandardMaterial ref={setGlow(0)} color="#7f8a86" metalness={0.9} roughness={0.42} emissive="#1a7a50" emissiveIntensity={0} />
        </mesh>
        <mesh geometry={g.wallBolts} material={ALLOY} />
      </group>

      {/* 1 · módulo de potência: dissipador, placa eletrônica e componentes */}
      <group ref={setPart(1)}>
        <mesh geometry={g.heatsink} material={ALLOY} />
        <mesh geometry={g.board}>
          <meshStandardMaterial ref={setGlow(1)} color="#123528" metalness={0.2} roughness={0.5} emissive="#0c4a30" emissiveIntensity={0} />
        </mesh>
        <mesh geometry={g.chips} material={TRIM} />
        <mesh geometry={g.cans} material={ALLOY_DARK} />
        <mesh geometry={g.coils} material={COPPER} />
        <mesh geometry={g.terminals} material={HV} />
      </group>

      {/* 2 · carcaça (cor e acabamento configuráveis) */}
      <group ref={setPart(2)}>
        <RoundedBox args={[1.7, 2.7, 0.55]} radius={0.24} smoothness={6} position={[0, 0, 0]}>
          <meshPhysicalMaterial
            ref={shell as never}
            color="#2a302d"
            roughness={0.4}
            metalness={0.35}
            clearcoat={1}
            clearcoatRoughness={0.18}
            envMapIntensity={1.3}
            emissive={green}
            emissiveIntensity={0}
          />
        </RoundedBox>
        {/* encaixe do painel: vedação e cavidade, visíveis na vista explodida */}
        <mesh geometry={g.gasket} material={TRIM} />
        <mesh geometry={g.gland}>
          <meshStandardMaterial ref={setGlow(2)} color="#111614" roughness={0.6} emissive={green} emissiveIntensity={0} />
        </mesh>
      </group>

      {/* 3 · painel frontal */}
      <group ref={setPart(3)}>
        {/* moldura de alumínio usinado em volta do vidro */}
        <mesh geometry={g.bezel} material={ALLOY} />
        <mesh geometry={g.glass}>
          <meshPhysicalMaterial
            ref={setGlow(3) as never}
            color="#05080a"
            roughness={0.1}
            metalness={0.2}
            clearcoat={1}
            clearcoatRoughness={0.06}
            reflectivity={0.9}
            envMapIntensity={1.6}
            emissive={green}
            emissiveIntensity={0}
          />
        </mesh>
        {/* faixa de luz sob a carcaça, ilumina a parede quando está carregando */}
        <mesh position={[0, -1.18, 0.29]}>
          <boxGeometry args={[0.9, 0.025, 0.02]} />
          <meshBasicMaterial color={green} toneMapped={false} />
        </mesh>
      </group>

      {/* 4 · display e anel de status */}
      <group ref={setPart(4)}>
        <mesh position={[0, 0.58, 0.33]}>
          <shapeGeometry args={[screenShape]} />
          <meshStandardMaterial ref={setGlow(4)} color="#020403" emissive="#0c4a30" emissiveIntensity={0} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.58, 0.333]}>
          <planeGeometry args={[0.86, 0.52]} />
          <meshBasicMaterial map={screen} transparent toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.25, 0.33]}>
          <torusGeometry args={[0.3, 0.022, 16, 96]} />
          <meshBasicMaterial ref={ring} color={green} toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.25, 0.325]} material={ALLOY}>
          <torusGeometry args={[0.345, 0.014, 12, 96]} />
        </mesh>
        <mesh position={[0, -0.25, 0.325]}>
          <circleGeometry args={[0.26, 48]} />
          <meshStandardMaterial color="#0a1410" roughness={0.3} />
        </mesh>
        {/* raio no centro do anel */}
        <mesh position={[0, -0.25, 0.33]} scale={0.16}>
          <shapeGeometry args={[boltShape]} />
          <meshBasicMaterial color={green} toneMapped={false} />
        </mesh>
      </group>

      {/* 5 · cabo e conector tipo 2 */}
      <group ref={setPart(5)}>
        <mesh geometry={g.cable}>
          <meshStandardMaterial ref={setGlow(5)} color="#1a1f1d" roughness={0.6} emissive={green} emissiveIntensity={0} />
        </mesh>
        <mesh geometry={g.plug} material={TRIM} />
        <mesh geometry={g.collar} material={ALLOY_DARK} />
        <mesh geometry={g.pins} material={COPPER} />
        <mesh position={[1.2, -0.24, 0.385]}>
          <planeGeometry args={[0.05, 0.05]} />
          <meshBasicMaterial color={green} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/** Geometrias das peças, uma por material. */
function buildParts() {
  const turned = (pts: P2[], at: P3, seg = 40) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg).translate(...at)
  const panel = (w: number, h: number, r: number, depth: number, z: number, bevel: number) => {
    const e = new THREE.ExtrudeGeometry(roundedRect(w, h, r) as THREE.Shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 12 })
    return e.translate(0, 0.05, z)
  }

  // placa de parede estampada, com rasgos de ajuste
  const slot = (x: number, y: number, w: number, h: number): P2[] => soften([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], Math.min(w, h) * 0.9)
  const wallPlate = plate(
    soften([[-0.75, -1.25], [0.75, -1.25], [0.75, 1.25], [-0.75, 1.25]], 0.14), 0.05, 0.012,
    [slot(0, 0, 0.3, 0.42), slot(-0.52, 0.6, 0.03, 0.12), slot(0.52, 0.6, 0.03, 0.12), slot(-0.52, -0.6, 0.03, 0.12), slot(0.52, -0.6, 0.03, 0.12)],
  ).translate(0, 0, -0.33)
  const wallBolts = merge([-0.95, 0.95].flatMap((y) => [-0.5, 0.5].flatMap((x) => [
    new THREE.CylinderGeometry(0.075, 0.075, 0.015, 24).rotateX(Math.PI / 2).translate(x, y, -0.285),
    new THREE.CylinderGeometry(0.045, 0.045, 0.05, 6).rotateX(Math.PI / 2).translate(x, y, -0.265),
  ])))

  // dissipador com aletas atrás, placa eletrônica na frente
  const fins: THREE.BufferGeometry[] = [box([1.1, 1.6, 0.05], [0, 0.05, -0.12])]
  for (let i = 0; i < 17; i++) fins.push(box([0.018, 1.56, 0.13], [-0.52 + i * 0.065, 0.05, -0.2]))
  const F = -0.03 // face da placa
  const capacitor = (x: number, y: number, r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 28).rotateX(Math.PI / 2).translate(x, y, F + h / 2)
  const chips: THREE.BufferGeometry[] = [
    box([0.22, 0.22, 0.03], [-0.28, 0.1, F + 0.015]), box([0.13, 0.13, 0.025], [-0.3, 0.38, F + 0.012]),
    // relés de saída
    ...[0, 1, 2].map((i) => box([0.2, 0.17, 0.13], [0.34, 0.08 - i * 0.22, F + 0.065])),
    // transistores presos ao dissipador
    ...[0, 1, 2, 3, 4, 5].map((i) => box([0.09, 0.12, 0.03], [-0.42 + i * 0.11, -0.62, F + 0.015])),
  ]
  for (let i = 0; i < 12; i++) chips.push(box([0.035, 0.02, 0.012], [-0.1 + (i % 4) * 0.06, 0.28 + Math.floor(i / 4) * 0.05, F + 0.006]))
  const coils = [0, 1].flatMap((i) =>
    Array.from({ length: 18 }, (_, k) => {
      const a = (k / 18) * Math.PI * 2
      return new THREE.TorusGeometry(0.045, 0.011, 8, 16).rotateY(Math.PI / 2).translate(0, 0.1, 0).rotateZ(a).translate(-0.28 + i * 0.32, -0.32, F + 0.06)
    }),
  )

  const route: P3[] = [[0, -1.36, 0], [0.02, -1.72, 0.12], [0.35, -2.02, 0.3], [0.88, -1.94, 0.34], [1.2, -1.4, 0.28], [1.2, -0.72, 0.25]]
  const rings = (x: number, y: number, z: number, r: number) => [0, 1, 2, 3].map((i) => new THREE.TorusGeometry(r - i * 0.006, 0.014, 8, 28).rotateX(Math.PI / 2).translate(x, y - i * 0.045, z))
  // conector: corpo afilado, gola com guia e os sete pinos do Tipo 2
  const at: P3 = [1.2, -0.3, 0.25]
  const plug = merge([
    turned([[0.06, -0.42], [0.075, -0.4], [0.1, -0.2], [0.125, 0], [0.13, 0.14], [0.155, 0.19], [0.165, 0.22], [0.165, 0.3], [0.15, 0.3]], at),
    new THREE.CylinderGeometry(0.14, 0.14, 0.02, 40).translate(at[0], at[1] + 0.29, at[2]),
    box([0.07, 0.2, 0.05], [at[0], at[1] - 0.12, at[2] + 0.1], [-0.1, 0, 0]),
    ...rings(1.2, -0.74, 0.25, 0.076), ...rings(0, -1.44, 0, 0.09),
  ])
  const pin = (x: number, z: number, r: number) => rod([at[0] + x, at[1] + 0.29, at[2] + z], [at[0] + x, at[1] + 0.325, at[2] + z], r, r, 16)
  return {
    wallPlate,
    wallBolts,
    heatsink: merge(fins),
    board: box([1.06, 1.52, 0.03], [0, 0.05, F - 0.015]),
    chips: merge(chips),
    cans: merge([capacitor(-0.38, 0.62, 0.1, 0.2), capacitor(-0.14, 0.62, 0.1, 0.2), capacitor(0.1, 0.62, 0.1, 0.2), capacitor(0.12, 0.05, 0.05, 0.11), capacitor(0.12, -0.08, 0.05, 0.11)]),
    coils: merge(coils),
    terminals: merge([0, 1, 2, 3, 4].map((i) => box([0.05, 0.14, 0.1], [0.24 + i * 0.056, 0.66, F + 0.05]))),
    gasket: panel(1.4, 2.22, 0.12, 0.004, 0.268, 0.004),
    gland: merge([turned([[0.15, 0], [0.15, -0.05], [0.115, -0.07], [0.11, -0.14], [0.08, -0.16]], [0, -1.33, 0]), new THREE.TorusGeometry(0.15, 0.015, 8, 32).rotateX(Math.PI / 2).translate(0, -1.355, 0)]),
    bezel: panel(1.42, 2.24, 0.13, 0.03, 0.268, 0.012),
    glass: panel(1.38, 2.2, 0.115, 0.02, 0.295, 0.006),
    cable: tube(route, 0.055, 96),
    plug,
    collar: new THREE.TorusGeometry(0.163, 0.012, 10, 48).rotateX(Math.PI / 2).translate(at[0], at[1] + 0.21, at[2]),
    pins: merge([pin(0, 0, 0.026), pin(0.075, 0, 0.026), pin(-0.075, 0, 0.026), pin(0.04, 0.07, 0.026), pin(-0.04, 0.07, 0.026), pin(0.045, -0.07, 0.016), pin(-0.045, -0.07, 0.016)]),
  }
}

let parts: ReturnType<typeof buildParts> | undefined
/** O carregador aparece em várias seções; todas dividem as mesmas geometrias. */
const chargerParts = () => (parts ??= buildParts())

const screenShape = roundedRect(0.92, 0.58, 0.04) as THREE.Shape
const boltShape = (() => {
  const s = new THREE.Shape()
  s.moveTo(0.2, 1)
  s.lineTo(-0.55, -0.1)
  s.lineTo(-0.05, -0.1)
  s.lineTo(-0.2, -1)
  s.lineTo(0.55, 0.15)
  s.lineTo(0.05, 0.15)
  s.closePath()
  return s
})()

/** Tela do carregador desenhada num canvas: estado de carga e potência atual. */
function makeScreen(power: string) {
  const W = 512
  const H = 310
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  const display = '"Space Grotesk Variable", system-ui, sans-serif'
  g.fillStyle = '#7f8f89'
  g.font = `500 30px ${display}`
  g.fillText('Carregando', 36, 62)
  g.fillStyle = '#eef3f1'
  g.font = `600 128px ${display}`
  g.fillText('78%', 30, 190)
  g.fillStyle = '#3df5a0'
  g.font = `500 34px ${display}`
  g.fillText(power, 36, 262)
  g.fillStyle = '#7f8f89'
  g.textAlign = 'right'
  g.fillText('1h12', W - 36, 262)
  // barra de carga
  g.fillStyle = 'rgba(255,255,255,0.1)'
  g.fillRect(36, 284, W - 72, 8)
  g.fillStyle = '#3df5a0'
  g.fillRect(36, 284, (W - 72) * 0.78, 8)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
