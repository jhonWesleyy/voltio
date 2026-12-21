import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { motion } from '../lib/motion'
import { getColor, getFinish, getPower, useConfigurator } from '../store/configurator'

export type ChargerMode = 'hero' | 'spin' | 'explode' | 'config'

/**
 * Carregador de parede modelado com primitivas: cada peça é um grupo
 * separado, o que permite a vista explodida sem depender de um .glb.
 * Ordem das peças = ordem dos rótulos em EXPLODED_PARTS.
 */
const EXPLODE_OFFSETS: [number, number, number][] = [
  [0, 0, -1.9], // placa de fixação
  [0, 0, -0.9], // módulo de potência
  [0, 0, 0.15], // carcaça
  [0, 0, 1.0], // painel frontal
  [0, 0.25, 1.7], // display e anel
  [1.5, -0.2, 0.4], // cabo e conector
]

const damp = THREE.MathUtils.damp

export function Charger({ mode }: { mode: ChargerMode }) {
  const root = useRef<THREE.Group>(null)
  const parts = useRef<(THREE.Group | null)[]>([])
  const shell = useRef<THREE.MeshPhysicalMaterial>(null)
  const ring = useRef<THREE.MeshStandardMaterial>(null)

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

  const cable = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1.2, 0),
      new THREE.Vector3(0.05, -1.9, 0.2),
      new THREE.Vector3(0.8, -2.1, 0.35),
      new THREE.Vector3(1.25, -1.4, 0.3),
      new THREE.Vector3(1.2, -0.45, 0.25),
    ])
    return new THREE.TubeGeometry(curve, 64, 0.055, 12, false)
  }, [])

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
    if (ring.current) ring.current.emissiveIntensity = 1.6 + Math.sin(t * 2.2) * 0.5

    let rx = 0
    let ry = 0
    let explode = 0
    if (mode === 'hero') {
      ry = -0.45 + motion.mouse.x * 0.5
      rx = motion.mouse.y * 0.25
      g.position.y = Math.sin(t * 1.1) * 0.08
    } else if (mode === 'spin') {
      ry = -0.4 + motion.spin * Math.PI * 2
      rx = 0.08
      g.position.y = Math.sin(t * 1.1) * 0.05
    } else if (mode === 'explode') {
      ry = -0.75 + motion.explode * 0.25
      rx = 0.12
      explode = motion.explode
    } else {
      ry = -0.35 + Math.sin(t * 0.4) * 0.08
    }
    g.rotation.y = mode === 'spin' ? ry : damp(g.rotation.y, ry, 4, dt)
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
        <RoundedBox args={[1.5, 2.5, 0.1]} radius={0.04} position={[0, 0, -0.33]}>
          <meshStandardMaterial ref={setGlow(0)} color="#1a1f1d" metalness={0.8} roughness={0.35} emissive={green} emissiveIntensity={0} />
        </RoundedBox>
        {[-0.95, 0.95].map((y) => (
          <mesh key={y} position={[0, y, -0.27]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.04, 16]} />
            <meshStandardMaterial color="#9aa5a0" metalness={1} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* 1 · módulo de potência */}
      <group ref={setPart(1)} position={[0, 0, 0]}>
        <mesh position={[0, 0.05, -0.08]}>
          <boxGeometry args={[1.05, 1.5, 0.28]} />
          <meshStandardMaterial ref={setGlow(1)} color="#38413d" metalness={0.7} roughness={0.4} emissive={green} emissiveIntensity={0} />
        </mesh>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[-0.42 + i * 0.14, 0.05, -0.25]}>
            <boxGeometry args={[0.05, 1.3, 0.1]} />
            <meshStandardMaterial color="#59645f" metalness={0.9} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0.25, 0.5, 0.08]}>
          <boxGeometry args={[0.3, 0.2, 0.06]} />
          <meshStandardMaterial color="#c58b2a" metalness={0.6} roughness={0.4} />
        </mesh>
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
        <mesh position={[0, -1.36, 0]}>
          <cylinderGeometry args={[0.12, 0.14, 0.12, 24]} />
          <meshStandardMaterial ref={setGlow(2)} color="#111614" roughness={0.6} emissive={green} emissiveIntensity={0} />
        </mesh>
      </group>

      {/* 3 · painel frontal */}
      <group ref={setPart(3)}>
        {/* moldura de alumínio usinado em volta do vidro */}
        <RoundedBox args={[1.44, 2.26, 0.05]} radius={0.03} position={[0, 0.05, 0.275]}>
          <meshStandardMaterial color="#b9c4bf" metalness={1} roughness={0.28} envMapIntensity={1.2} />
        </RoundedBox>
        <RoundedBox args={[1.38, 2.2, 0.06]} radius={0.025} position={[0, 0.05, 0.29]}>
          <meshPhysicalMaterial
            ref={setGlow(3) as never}
            color="#05080a"
            roughness={0.04}
            metalness={0.2}
            clearcoat={1}
            clearcoatRoughness={0.02}
            reflectivity={0.9}
            envMapIntensity={1.6}
            emissive={green}
            emissiveIntensity={0}
          />
        </RoundedBox>
        {/* faixa de luz sob a carcaça, ilumina a parede quando está carregando */}
        <mesh position={[0, -1.18, 0.29]}>
          <boxGeometry args={[0.9, 0.025, 0.02]} />
          <meshBasicMaterial color={green} toneMapped={false} />
        </mesh>
      </group>

      {/* 4 · display e anel de status */}
      <group ref={setPart(4)}>
        <mesh position={[0, 0.58, 0.33]}>
          <planeGeometry args={[0.9, 0.56]} />
          <meshStandardMaterial ref={setGlow(4)} color="#020403" emissive={green} emissiveIntensity={0} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.58, 0.333]}>
          <planeGeometry args={[0.86, 0.52]} />
          <meshBasicMaterial map={screen} transparent toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.25, 0.33]}>
          <torusGeometry args={[0.3, 0.035, 16, 64]} />
          <meshStandardMaterial ref={ring} color={green} emissive={green} emissiveIntensity={1.8} toneMapped={false} />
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
        <mesh geometry={cable}>
          <meshStandardMaterial ref={setGlow(5)} color="#121614" roughness={0.55} emissive={green} emissiveIntensity={0} />
        </mesh>
        <group position={[1.2, -0.3, 0.25]}>
          <mesh>
            <cylinderGeometry args={[0.13, 0.11, 0.45, 24]} />
            <meshStandardMaterial color="#1b201e" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.12, 24]} />
            <meshStandardMaterial color="#2b3330" roughness={0.3} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.06, 0.13]}>
            <boxGeometry args={[0.08, 0.1, 0.02]} />
            <meshBasicMaterial color={green} toneMapped={false} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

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
