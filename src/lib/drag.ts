import { usePlayback } from '../store/playback'

/**
 * Giro dos modelos com o dedo ou o mouse. A interface escreve aqui e o
 * useFrame lê, como em `motion`: arrastar não causa render no React.
 */
export type Spin = { yaw: number; velocity: number; held: boolean; rest: number }
const spin = (): Spin => ({ yaw: 0, velocity: 0, held: false, rest: 0 })

export const drag = {
  hero: spin(),
  spin: spin(),
  explode: spin(),
  config: spin(),
  vehicles: spin(),
  fleet: spin(),
}
export type DragKey = keyof typeof drag

const TURN = Math.PI * 2
const RETURN_AFTER = 1.6 // segundos parado antes de voltar ao ângulo da cena

/** Avança inércia e retorno. Chame uma vez por frame em cada cena; devolve o ângulo a somar. */
export function stepSpin(s: Spin, dt: number) {
  if (s.held) return s.yaw
  if (Math.abs(s.velocity) > 0.02) {
    s.yaw += s.velocity * dt
    s.velocity *= Math.exp(-3.2 * dt)
    s.rest = 0
    return s.yaw
  }
  s.velocity = 0
  if (s.yaw === 0 || usePlayback.getState().paused) return s.yaw
  s.rest += dt
  if (s.rest > RETURN_AFTER) {
    // volta pelo caminho mais curto
    const home = Math.round(s.yaw / TURN) * TURN
    s.yaw = home + (s.yaw - home) * Math.exp(-2.4 * dt)
    if (Math.abs(s.yaw - home) < 0.001) s.yaw = 0
  }
  return s.yaw
}
