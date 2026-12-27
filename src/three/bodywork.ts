import * as THREE from 'three'
import type { BodyMasks } from './materials'

/**
 * Carroceria como uma superfície única. Para cada estação em x, a seção vai da
 * soleira direita à esquerda passando pelo teto. O resultado é uma lataria
 * contínua, com reflexos que correm sem emenda; vidros e vãos vêm das máscaras.
 */
export type BodySpec = {
  back: number
  front: number
  halfWidth: number
  /** altura da soleira */
  sill: number
  /** altura do topo nas pontas: [traseira, frente] */
  nose: [number, number]
  arches: { x: number; y: number; r: number }[]
  /** linha de cintura (fim da lateral) */
  belt: (x: number) => number
  /** capô, base do vidro e tampa traseira, no centro */
  deck: (x: number) => number
  /** linha do teto; abaixo do deck, não há cabine */
  roof: (x: number) => number
  /** meia-largura da cabine na base e no teto */
  cabin: [number, number]
  /** largura relativa da lateral na altura y */
  flank: (x: number, y: number) => number
  /** expoentes de arredondamento das pontas: [planta, perfil] */
  round?: [number, number]
}

const SIDE = 18
const UPPER = 26

export function buildBody(s: BodySpec) {
  const [pw, ph] = s.round ?? [7, 12]
  const end = (x: number, p: number, q: number) => {
    const t = Math.min(1, x > 0 ? x / s.front : x / s.back)
    return Math.max(1e-5, (1 - t ** p) ** (1 / q))
  }

  // estações: mais densas nas pontas e nas caixas de roda
  const xs: number[] = []
  const N = 120
  for (let i = 0; i <= N; i++) {
    const k = Math.sin(((i / N) * 2 - 1) * (Math.PI / 2))
    xs.push(k < 0 ? -k * s.back : k * s.front)
  }
  for (let i = 1; i < 60; i++) xs.push(s.back + ((s.front - s.back) * i) / 60)
  for (const a of s.arches) {
    for (let i = 0; i <= 28; i++) xs.push(a.x - Math.cos((i / 28) * Math.PI) * a.r * 0.9999)
    xs.push(a.x - a.r * 1.0001, a.x + a.r * 1.0001)
  }
  xs.sort((a, b) => a - b)

  const width = (x: number, y: number) => s.halfWidth * end(x, pw, 2.6) * s.flank(x, y)
  // só a parte de cima desce nas pontas; a de baixo segue reta e fecha o para-choque
  const squash = (x: number, y: number) => {
    const n = s.nose[x < 0 ? 0 : 1]
    return n + (y - n) * end(x, ph, 2.6)
  }
  const beltAt = (x: number) => squash(x, s.belt(x))

  /** Curva de cima da seção em x (u: 0 na cintura, 1 no centro), em [z, y]. */
  const upper = (x: number) => {
    const ew = end(x, pw, 2.6)
    const belt = beltAt(x)
    const deck = squash(x, s.deck(x))
    const gap = squash(x, s.roof(x)) - deck
    const g = (gap + Math.sqrt(gap * gap + 0.0006)) / 2
    const full = THREE.MathUtils.smoothstep(g, 0, 0.4)
    const zb = width(x, belt)
    const zg = Math.min(s.cabin[0] * ew, zb * 0.97)
    const zr = THREE.MathUtils.lerp(zg, Math.min(s.cabin[1] * ew, zg), full)
    const crown = (z: number) => belt + (deck - belt) * (1 - (z / zb) ** 2)
    const ctrl: [number, number][] = [
      [zb, belt],
      [zb * 0.985, belt + (crown(zb * 0.9) - belt) * 0.55],
      [zg, crown(zg) + g * 0.02],
      [THREE.MathUtils.lerp(zg, zr, 0.5), crown(zg) + g * 0.45],
      [zr, crown(zr) + g * 0.86],
      [zr * 0.86, crown(zr * 0.86) + g * 0.965],
      [zr * 0.45, crown(zr * 0.45) + g * 0.995],
      [0, deck + g],
    ]
    // B-spline: espelha os pontos no centro e prolonga na cintura
    const n = ctrl.length
    const at = (i: number): [number, number] => {
      if (i < 0) return [2 * ctrl[0][0] - ctrl[-i][0], 2 * ctrl[0][1] - ctrl[-i][1]]
      if (i >= n) return [-ctrl[2 * n - 2 - i][0], ctrl[2 * n - 2 - i][1]]
      return ctrl[i]
    }
    return (u01: number): [number, number] => {
      const u = u01 * (n - 1)
      const k = Math.min(Math.floor(u), n - 2)
      const t = u - k
      const w = [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6]
      let z = 0
      let y = 0
      for (let j = 0; j < 4; j++) {
        const p = at(k - 1 + j)
        z += w[j] * p[0]
        y += w[j] * p[1]
      }
      return [z, y]
    }
  }

  // normais por diferença finita na própria superfície: não dependem do tamanho
  // dos triângulos, então o reflexo não ganha riscos perto das caixas de roda
  const H = 0.004
  const clampX = (x: number) => THREE.MathUtils.clamp(x, s.back + 1e-4, s.front - 1e-4)
  const sideNormal = (x: number, y: number) => {
    const [a, b] = [clampX(x - H), clampX(x + H)]
    return new THREE.Vector3(-(width(b, y) - width(a, y)) / (b - a), -(width(x, y + H) - width(x, y - H)) / (2 * H), 1).normalize()
  }
  type Curve = (u: number) => [number, number]
  const upperNormal = (u: number, dx: number, here: Curve, before: Curve, after: Curve) => {
    const [za, ya] = before(u)
    const [zb, yb] = after(u)
    const [z0, y0] = here(Math.max(0, u - 0.01))
    const [z1, y1] = here(Math.min(1, u + 0.01))
    return new THREE.Vector3(dx, yb - ya, zb - za).cross(new THREE.Vector3(0, y0 - y1, z0 - z1)).normalize().negate()
  }

  const half = 2 + SIDE + UPPER // lábio (2) + lateral + parte de cima
  const rows = half * 2 - 1
  const pos: number[] = []
  const nor: number[] = []
  const down = new THREE.Vector3(0, -1, 0)
  for (const x of xs) {
    let bottom = s.sill + 0.05 * (1 - end(x, pw, 2.6))
    for (const a of s.arches) {
      const d = a.r * a.r - (x - a.x) ** 2
      if (d > 0) bottom = Math.max(bottom, a.y + Math.sqrt(d))
    }
    const belt = Math.max(beltAt(x), bottom + 0.004)
    const section: [number, number, THREE.Vector3][] = [
      [width(x, bottom) * 0.93, bottom + 0.004, down],
      [width(x, bottom), bottom, down],
    ]
    for (let i = 0; i < SIDE; i++) {
      const y = bottom + ((belt - bottom) * i) / (SIDE - 1)
      section.push([width(x, y), y, sideNormal(x, y)])
    }
    const [xa, xb] = [clampX(x - H), clampX(x + H)]
    const [here, before, after] = [upper(x), upper(xa), upper(xb)]
    for (let i = 1; i <= UPPER; i++) {
      const [z, y] = here(i / UPPER)
      section.push([z, y, upperNormal(i / UPPER, xb - xa, here, before, after)])
    }
    for (let j = 0; j < rows; j++) {
      const m = j < half
      const [z, y, n] = section[m ? j : rows - 1 - j]
      pos.push(x, y, m ? z : -z)
      nor.push(n.x, n.y, m ? n.z : -n.z)
    }
  }

  const idx: number[] = []
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < rows - 1; j++) {
      if (j === 1 || j === rows - 3) continue // quina viva entre o lábio e a lateral
      const a = i * rows + j
      const b = a + rows
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setIndex(idx)
  return geo
}

/** Pincel das máscaras: desenha em metros, nas coordenadas do veículo. */
export type Brush = {
  glass: (d: (c: CanvasRenderingContext2D) => void) => void
  trim: (d: (c: CanvasRenderingContext2D) => void) => void
  light: (d: (c: CanvasRenderingContext2D) => void) => void
  accent: (d: (c: CanvasRenderingContext2D) => void) => void
  seam: (d: (c: CanvasRenderingContext2D) => void, width?: number) => void
}
type Draw = (b: Brush) => void

function maskTexture(u: [number, number], v: [number, number], width: number, draws: Draw[]) {
  const c = document.createElement('canvas')
  const du = u[1] - u[0]
  const dv = v[1] - v[0]
  c.width = width
  c.height = Math.min(2048, Math.max(256, Math.round((width * dv) / du)))
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  g.setTransform(c.width / du, 0, 0, -c.height / dv, (-u[0] * c.width) / du, c.height + (v[0] * c.height) / dv)
  g.lineJoin = g.lineCap = 'round'
  const fill = (color: string) => (d: (c: CanvasRenderingContext2D) => void) => {
    g.fillStyle = color
    g.beginPath()
    d(g)
    g.fill()
  }
  const brush: Brush = {
    glass: fill('#f00'), trim: fill('#ff0'), light: fill('#00f'), accent: fill('#0ff'),
    seam: (d, w = 0.009) => {
      g.strokeStyle = '#0f0'
      g.lineWidth = w
      g.beginPath()
      d(g)
      g.stroke()
    },
  }
  draws.forEach((d) => d(brush))
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 8
  return t
}

export function buildMasks(
  geo: THREE.BufferGeometry,
  d: { side: Draw; right?: Draw; left?: Draw; top: Draw; front: Draw; back: Draw },
  width = 2048,
): BodyMasks {
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox!
  const x: [number, number] = [min.x, max.x]
  const y: [number, number] = [min.y, max.y]
  const z: [number, number] = [min.z, max.z]
  const right = maskTexture(x, y, width, d.right ? [d.side, d.right] : [d.side])
  return {
    right,
    left: d.right || d.left ? maskTexture(x, y, width, d.left ? [d.side, d.left] : [d.side]) : right,
    top: maskTexture(x, z, width, [d.top]),
    front: maskTexture(z, y, width / 2, [d.front]),
    back: maskTexture(z, y, width / 2, [d.back]),
    min: min.clone(),
    size: max.clone().sub(min),
  }
}
