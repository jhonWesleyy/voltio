import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import type { XrayState } from './materials'

/**
 * Estúdio fotográfico dos veículos: um painel longo no teto desenha a linha de
 * luz na lataria, tiras laterais marcam as quinas e o resto fica escuro para dar
 * contraste. `s` é a escala do veículo (1 = carro).
 */
export function Studio({ s = 1 }: { s?: number }) {
  return (
    <>
      <ambientLight intensity={0.1} />
      <directionalLight position={[4 * s, 7 * s, 5 * s]} intensity={1.1} color="#fff6ec" />
      <directionalLight position={[-6 * s, 4 * s, -5 * s]} intensity={1.4} color="#cfe6ff" />
      <Environment resolution={512} frames={1}>
        <color attach="background" args={['#141b19']} />
        <Lightformer form="rect" intensity={5} position={[0, 6, 1.5]} rotation-x={Math.PI / 2} scale={[14, 1.6, 1]} />
        <Lightformer form="rect" intensity={2} position={[0, 6, -2.4]} rotation-x={Math.PI / 2} scale={[14, 0.7, 1]} />
        <Lightformer form="rect" intensity={1.5} position={[0, 3.2, 8]} rotation-y={Math.PI} scale={[16, 1.6, 1]} />
        <Lightformer form="rect" intensity={0.55} position={[0, 0.2, 8]} rotation-y={Math.PI} scale={[18, 2.6, 1]} />
        <Lightformer form="rect" intensity={2.6} position={[8, 2.4, 3]} rotation-y={-Math.PI / 2} scale={[5, 1.2, 1]} />
        <Lightformer form="rect" intensity={2} position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[1.2, 6, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[0, 2.5, -8]} scale={[12, 1, 1]} />
      </Environment>
    </>
  )
}

export type Footprint = {
  /** comprimento e largura do veículo */
  body: [number, number]
  /** pontos de apoio dos pneus: x, z, comprimento e largura */
  tires: [number, number, number, number][]
  /** intensidade da sombra sob a carroceria; menor quando ela é alta */
  density?: number
}

/**
 * Poça de luz no chão, que some nas bordas, e a sombra do veículo por cima.
 * O veículo não se move em relação ao chão, então a sombra é pintada uma vez
 * num canvas em vez de renderizada em tempo real.
 */
export function StudioFloor({ size, body, tires, density = 0.85, state }: { size: number; state: XrayState } & Footprint) {
  const depth = size * 0.7
  const glow = useRef<THREE.MeshBasicMaterial>(null)
  // no raio-x a câmera chega perto: a luz baixa para não ser cortada na borda da cena
  useFrame(() => {
    if (glow.current) glow.current.opacity = 0.2 - state.xray * 0.15
  })
  const [light, shadow] = useMemo(() => {
    const W = 1024
    const H = Math.round(W * 0.7)
    const canvas = (w: number, h: number) => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      return [c, c.getContext('2d')!] as const
    }
    const texture = (c: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      return t
    }
    const [lc, lg] = canvas(256, 256)
    const r = lg.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (let i = 0; i <= 12; i++) {
      const v = Math.round(255 * (1 - i / 12) ** 1.7)
      r.addColorStop(i / 12, `rgb(${v},${v},${v})`)
    }
    lg.fillStyle = r
    lg.fillRect(0, 0, 256, 256)

    const [sc, sg] = canvas(W, H)
    const m = W / size // pixels por metro
    // shadowBlur em vez de filter: funciona também no Safari
    const blob = (x: number, z: number, l: number, w: number, blur: number, a: number) => {
      sg.shadowColor = `rgba(0,0,0,${a})`
      sg.shadowBlur = blur * m
      sg.shadowOffsetX = W * 2
      sg.fillStyle = '#000'
      sg.beginPath()
      sg.roundRect(W / 2 + (x - l / 2) * m - W * 2, H / 2 + (z - w / 2) * m, l * m, w * m, Math.min(l, w) * 0.3 * m)
      sg.fill()
    }
    const [L, B] = body
    blob(0, 0, L * 0.96, B * 0.92, B * 0.55, density * 0.7)
    blob(0, 0, L * 0.9, B * 0.8, B * 0.18, density)
    tires.forEach(([x, z, l, w]) => blob(x, z, l, w, w * 0.6, 0.95))
    const pool = texture(lc)
    pool.colorSpace = THREE.NoColorSpace
    return [pool, texture(sc)]
  }, [size, body, tires, density])
  useEffect(() => () => (light.dispose(), shadow.dispose()), [light, shadow])
  return (
    <>
      {/* a luz vai em alphaMap, com os 8 bits inteiros, para o degradê não marcar faixas */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={-2}>
        <planeGeometry args={[size, depth]} />
        <meshBasicMaterial ref={glow} color="#96b6aa" alphaMap={light} opacity={0.2} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
        <planeGeometry args={[size, depth]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  )
}
