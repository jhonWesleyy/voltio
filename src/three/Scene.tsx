import { Canvas } from '@react-three/fiber'
import { View } from '@react-three/drei'

/**
 * Canvas único, fixo sobre a página e sem eventos de ponteiro. Cada <View>
 * desenha só dentro do retângulo do seu elemento, e Views fora da tela
 * não são renderizadas.
 */
export default function Scene() {
  return (
    <Canvas
      className="!pointer-events-none"
      // lvh: a altura não muda quando a barra do navegador some, e o canvas não é recriado no meio da rolagem
      style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100lvh', zIndex: 30, pointerEvents: 'none' }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      eventSource={document.getElementById('root')!}
    >
      <View.Port />
    </Canvas>
  )
}
