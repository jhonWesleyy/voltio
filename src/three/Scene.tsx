import { Canvas } from '@react-three/fiber'
import { View } from '@react-three/drei'
import { isCoarsePointer } from '../lib/device'

/**
 * Canvas único, fixo sobre a página e sem eventos de ponteiro. Cada <View>
 * desenha só dentro do retângulo do seu elemento, e Views fora da tela
 * não são renderizadas.
 */
export default function Scene() {
  const mobile = isCoarsePointer()
  return (
    <Canvas
      className="!fixed inset-0 !pointer-events-none"
      style={{ position: 'fixed', inset: 0, zIndex: 30, pointerEvents: 'none' }}
      dpr={mobile ? [1, 1.5] : [1, 2]}
      gl={{ antialias: !mobile, alpha: true, powerPreference: 'high-performance' }}
      eventSource={document.getElementById('root')!}
    >
      <View.Port />
    </Canvas>
  )
}
