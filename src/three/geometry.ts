import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export type P2 = [number, number]
export type P3 = [number, number, number]

/** Spline cúbica natural por pontos (x crescente). Fora do intervalo, repete a ponta. */
export function spline(points: P2[]) {
  const n = points.length - 1
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const m = new Array(n + 1).fill(0) // segundas derivadas
  const c = new Array(n + 1).fill(0)
  const d = new Array(n + 1).fill(0)
  for (let i = 1; i < n; i++) {
    const h0 = xs[i] - xs[i - 1]
    const h1 = xs[i + 1] - xs[i]
    const w = 2 * (h0 + h1) - h0 * c[i - 1]
    c[i] = h1 / w
    d[i] = (6 * ((ys[i + 1] - ys[i]) / h1 - (ys[i] - ys[i - 1]) / h0) - h0 * d[i - 1]) / w
  }
  for (let i = n - 1; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1]
  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n]) return ys[n]
    let i = 0
    while (x > xs[i + 1]) i++
    const h = xs[i + 1] - xs[i]
    const a = (xs[i + 1] - x) / h
    const b = 1 - a
    return a * ys[i] + b * ys[i + 1] + (((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * h * h) / 6
  }
}

/** Junta geometrias que usam o mesmo material numa só, para gastar uma chamada de desenho. */
export function merge(parts: THREE.BufferGeometry[]) {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p))
  const out = mergeVertices(mergeGeometries(flat)!)
  parts.forEach((p) => p.dispose())
  flat.forEach((p) => p.dispose())
  return out
}

export function box(size: P3, at: P3 = [0, 0, 0], rot: P3 = [0, 0, 0]) {
  const g = new THREE.BoxGeometry(...size)
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...at))
  return g
}

/** Cilindro entre dois pontos. */
export function rod(a: P3, b: P3, r: number, r2 = r, seg = 20) {
  const va = new THREE.Vector3(...a)
  const dir = new THREE.Vector3(...b).sub(va)
  const len = dir.length()
  const g = new THREE.CylinderGeometry(r2, r, len, seg)
  g.translate(0, len / 2, 0)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()))
  g.translate(...a)
  return g
}

export function tube(points: P3[], r: number, seg = 48) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 12)
}

/** Placa com contorno livre e bordas chanfradas, centrada em z. */
export function plate(points: P2[], depth: number, bevel = 0.02, holes: P2[][] = []) {
  const s = new THREE.Shape(points.map((p) => new THREE.Vector2(...p)))
  s.holes = holes.map((h) => new THREE.Path(h.map((p) => new THREE.Vector2(...p))))
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 })
  g.translate(0, 0, -depth / 2)
  return g
}

export function roundedRect(w: number, h: number, r: number, path: THREE.Path = new THREE.Shape()) {
  const x = w / 2
  const y = h / 2
  path.moveTo(-x + r, -y)
  path.lineTo(x - r, -y)
  path.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
  path.lineTo(x, y - r)
  path.absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  path.lineTo(-x + r, y)
  path.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
  path.lineTo(-x, -y + r)
  path.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  return path
}

type Ring = { y: number; w: number; h: number; n?: number }
/**
 * Volume orgânico ao longo de x: em cada estação, um anel superelíptico
 * (meia-largura w, meia-altura h). Serve para tanque, banco, retrovisor e farol.
 */
export function pod(x0: number, x1: number, ring: (t: number) => Ring, nx = 36, nr = 32) {
  const pos: number[] = []
  const idx: number[] = []
  const pow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e
  for (let i = 0; i <= nx; i++) {
    const t = (1 - Math.cos((i / nx) * Math.PI)) / 2
    const r = ring(t)
    const cap = Math.max(1e-3, (1 - Math.abs(2 * t - 1) ** 5) ** 0.45) // fecha as pontas arredondadas
    for (let j = 0; j < nr; j++) {
      const a = (j / nr) * Math.PI * 2
      const e = 2 / (r.n ?? 2.6)
      pos.push(x0 + (x1 - x0) * t, r.y + pow(Math.sin(a), e) * r.h * cap, pow(Math.cos(a), e) * r.w * cap)
    }
  }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nr; j++) {
      const a = i * nr + j
      const b = i * nr + ((j + 1) % nr)
      idx.push(a, b, a + nr, b, b + nr, a + nr)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.setIndex(x1 > x0 ? idx.reverse() : idx)
  g.computeVertexNormals()
  return g
}

/** Arredonda os cantos de um polígono. */
export function soften(points: P2[], r: number, steps = 6): P2[] {
  return points.flatMap((p, i) => {
    const a = points[(i + points.length - 1) % points.length]
    const b = points[(i + 1) % points.length]
    const cut = (q: P2): P2 => {
      const d = Math.hypot(q[0] - p[0], q[1] - p[1])
      const k = Math.min(r / d, 0.45)
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]
    }
    const [s, e] = [cut(a), cut(b)]
    return Array.from({ length: steps + 1 }, (_, j): P2 => {
      const t = j / steps
      const [u, v, w] = [(1 - t) ** 2, 2 * t * (1 - t), t * t]
      return [u * s[0] + v * p[0] + w * e[0], u * s[1] + v * p[1] + w * e[1]]
    })
  })
}
