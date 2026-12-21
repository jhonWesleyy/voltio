/**
 * Valores que mudam a cada frame (scroll, mouse). Ficam fora do React de
 * propósito: o GSAP escreve aqui e o useFrame do R3F lê, sem re-render.
 */
export const motion = {
  /** relógio dos movimentos contínuos (flutuar, pulsar); para quando o usuário pausa */
  idleTime: 0,
  mouse: { x: 0, y: 0 },
  spin: 0,
  explode: 0,
  activePart: -1,
  /** seção de veículos: mix 0 = carro, 1 = moto; xray e carga por veículo (0 a 1) */
  vehicles: { mix: 0, car: { xray: 0, charge: 0 }, moto: { xray: 0, charge: 0 } },
  /** seção de frotas: pos vai de 0 (van) a 2 (caminhão); xray e carga por veículo */
  fleet: {
    pos: 0,
    van: { xray: 0, charge: 0 },
    bus: { xray: 0, charge: 0 },
    truck: { xray: 0, charge: 0 },
  },
}
