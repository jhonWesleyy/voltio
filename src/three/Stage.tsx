import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, PerspectiveCamera, View } from '@react-three/drei'
import * as THREE from 'three'
import { Charger, type ChargerMode } from './Charger'
import { useConfigurator, type FocusId } from '../store/configurator'

const CAMERAS: Record<ChargerMode, [number, number, number]> = {
  hero: [0, 0.1, 6.6],
  spin: [0, 0.2, 7.2],
  explode: [0.6, 0.6, 9.5],
  config: [0, 0, 7],
}

/** Posição da câmera e ponto de mira para cada detalhe do configurador. */
const FOCUS: Record<FocusId, { pos: [number, number, number]; look: [number, number, number] }> = {
  geral: { pos: [0, -0.2, 7.6], look: [0, -0.5, 0] },
  display: { pos: [-0.5, 0.75, 3.1], look: [-0.1, 0.45, 0.3] },
  conector: { pos: [3.4, 0.4, 4.2], look: [0.8, -0.4, 0.5] },
  base: { pos: [-2.6, 0.6, -2.4], look: [0, 0, -0.3] },
}

function FocusRig() {
  const cam = useRef<THREE.PerspectiveCamera>(null)
  const look = useRef(new THREE.Vector3(0, -0.5, 0))
  const pos = useRef(new THREE.Vector3())
  const tmp = useRef(new THREE.Vector3())
  useFrame((_, dt) => {
    const c = cam.current
    if (!c) return
    const f = FOCUS[useConfigurator.getState().focus]
    const k = 1 - Math.exp(-3 * dt)
    c.position.lerp(pos.current.set(...f.pos), k)
    look.current.lerp(tmp.current.set(...f.look), k)
    c.lookAt(look.current)
  })
  return <PerspectiveCamera ref={cam} makeDefault position={FOCUS.geral.pos} fov={35} near={0.5} far={40} />
}

/**
 * Luz de estúdio: softboxes retangulares refletidas no acabamento (Lightformer),
 * uma luz-chave quente, um recorte frio por trás e o verde da marca só no reflexo.
 */
function Lights() {
  return (
    <>
      <ambientLight intensity={0.12} />
      <directionalLight position={[3, 5, 5]} intensity={1.4} color="#fff6ec" />
      <directionalLight position={[-4, 2, -4]} intensity={1.2} color="#cfe6ff" />
      <Environment resolution={512} frames={1}>
        <color attach="background" args={['#0d1311']} />
        {/* softbox principal acima, gera o reflexo longo no topo da carcaça */}
        <Lightformer form="rect" intensity={4} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[10, 2.5, 1]} />
        {/* tiras laterais: desenham as bordas arredondadas com uma linha de luz */}
        <Lightformer form="rect" intensity={2.2} position={[-5, 0.5, 1]} rotation-y={Math.PI / 2} scale={[0.6, 8, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[5, 0.5, 1]} rotation-y={-Math.PI / 2} scale={[0.6, 8, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[0, 0, 6]} scale={[8, 4, 1]} />
        {/* faixa inclinada: o reflexo que atravessa o vidro do painel */}
        <Lightformer form="rect" intensity={0.9} position={[-6.1, 1.5, 4.4]} target={[0, 0, 0]} scale={[0.5, 9, 1]} />
        <Lightformer form="ring" intensity={2} color="#3df5a0" position={[-4, -2, -3]} scale={3} />
      </Environment>
    </>
  )
}

/** Uma janela 3D presa a um elemento do DOM. Todas compartilham um único Canvas. */
export function ChargerView({ mode, className }: { mode: ChargerMode; className?: string }) {
  return (
    <View className={className}>
      {mode === 'config' ? (
        <FocusRig />
      ) : (
        <PerspectiveCamera makeDefault position={CAMERAS[mode]} fov={35} near={0.5} far={40} onUpdate={(c) => c.lookAt(0, -0.25, 0)} />
      )}
      <Lights />
      <Charger mode={mode} />
      {(mode === 'hero' || mode === 'config') && (
        <ContactShadows position={[0, -2.45, 0]} opacity={0.55} scale={7} blur={2.6} far={3} resolution={256} frames={1} color="#000000" />
      )}
    </View>
  )
}
