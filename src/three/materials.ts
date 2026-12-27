import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export const VOLT = new THREE.Color('#3df5a0')
export type XrayState = { xray: number; charge: number }

const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)

/** Acabamentos compartilhados entre os veículos: um material por tipo de superfície. */
export const RUBBER = std({ color: '#161918', roughness: 0.82 })
export const ALLOY = std({ color: '#c3cbc8', metalness: 1, roughness: 0.24 })
export const ALLOY_DARK = std({ color: '#4a5250', metalness: 0.95, roughness: 0.36 })
export const DISC = std({ color: '#8b9390', metalness: 1, roughness: 0.42 })
export const TRIM = std({ color: '#101312', roughness: 0.5, metalness: 0.15 })
export const LINER = std({ color: '#060807', roughness: 0.95, side: THREE.DoubleSide })
export const COPPER = std({ color: '#d98a55', metalness: 1, roughness: 0.28 })
/** Laranja: a cor padrão dos cabos de alta tensão nos veículos elétricos. */
export const HV = std({ color: '#ff7a2e', emissive: '#ff6a1a', emissiveIntensity: 0.55, roughness: 0.45 })
export const LED_AMBER = new THREE.MeshBasicMaterial({ color: '#ffab3d', toneMapped: false })
export const LED_WHITE = new THREE.MeshBasicMaterial({ color: '#f4fffb', toneMapped: false })
export const LED_RED = new THREE.MeshBasicMaterial({ color: '#ff2e44', toneMapped: false })
export const LED_VOLT = new THREE.MeshBasicMaterial({ color: VOLT, toneMapped: false })

/**
 * Máscaras projetadas sobre a carroceria (ver bodywork.ts). Em cada textura:
 * vermelho = vidro, verde = vão entre painéis, azul = luz, amarelo = acabamento
 * escuro, ciano = filete verde da marca.
 */
export type BodyMasks = {
  right: THREE.Texture
  left: THREE.Texture
  top: THREE.Texture
  front: THREE.Texture
  back: THREE.Texture
  min: THREE.Vector3
  size: THREE.Vector3
}

type ShellOptions = { color: string; roughness?: number; metalness?: number; clearcoat?: number; masks?: BodyMasks }

const MASK_PARS = /* glsl */ `
uniform sampler2D uRight; uniform sampler2D uLeft; uniform sampler2D uTop; uniform sampler2D uFront; uniform sampler2D uBack;
uniform vec3 uMin; uniform vec3 uSize;
float bodyAccent = 0.0;
vec4 bodyMask() {
  vec3 p = (vObj - uMin) / uSize;
  vec3 n = abs(normalize(vObjN));
  // as leituras ficam fora dos ifs para as derivadas (mipmap) continuarem válidas
  vec3 r = texture2D(uRight, p.xy).rgb, l = texture2D(uLeft, p.xy).rgb, t = texture2D(uTop, p.xz).rgb;
  vec3 f = texture2D(uFront, p.zy).rgb, b = texture2D(uBack, p.zy).rgb;
  vec3 m = n.z > 0.56 ? (vObjN.z > 0.0 ? r : l) : (n.x > 0.6 && n.x > n.y * 1.35 ? (vObjN.x > 0.0 ? f : b) : t);
  if (vObjN.y < -0.8) m = vec3(1.0, 1.0, 0.0); // dobra inferior da chapa
  float trim = min(m.r, m.g);
  float accent = min(m.g - trim, m.b);
  bodyAccent = accent / max(m.b, 0.001);
  return vec4(m.r - trim, m.g - trim - accent, m.b, trim); // vidro, vão, luz, acabamento
}
`

/**
 * Pintura da carroceria. Dois acréscimos sobre o MeshPhysicalMaterial:
 * - com `masks`, vidros, vãos e luzes saem do shader, rentes à superfície;
 * - no raio-x a opacidade segue o ângulo de visão, então o contorno continua legível.
 */
export function createShellMaterial({ color, roughness = 0.3, metalness = 0.5, clearcoat = 1, masks }: ShellOptions) {
  const mat = new THREE.MeshPhysicalMaterial({
    color, roughness, metalness, clearcoat, clearcoatRoughness: 0.09, transparent: true,
  })
  const xray = { value: 0 }
  mat.userData.xray = xray
  mat.onBeforeCompile = (s) => {
    s.uniforms.uXray = xray
    s.uniforms.uVolt = { value: VOLT }
    if (masks) {
      Object.assign(s.uniforms, {
        uRight: { value: masks.right }, uLeft: { value: masks.left }, uTop: { value: masks.top },
        uFront: { value: masks.front }, uBack: { value: masks.back }, uMin: { value: masks.min }, uSize: { value: masks.size },
      })
    }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj; varying vec3 vObjN; uniform float uXray; uniform vec3 uVolt;\n${masks ? MASK_PARS : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 bm = ${masks ? 'bodyMask()' : 'vec4(0.0)'};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.006, 0.009, 0.009), bm.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.008), max(bm.g, bm.a));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(roughnessFactor, 0.12, bm.r), 0.55, max(bm.g, bm.a));`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor *= 1.0 - max(max(bm.r, bm.g), bm.a);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 1.0 - max(bm.g, bm.a * 0.85);
        #endif`)
      .replace('#include <opaque_fragment>', `
        vec3 lamp = vObj.x > 0.0 ? vec3(1.0, 1.06, 1.04) * 2.2 : vec3(2.6, 0.05, 0.1);
        ${masks ? 'lamp = mix(lamp, uVolt, bodyAccent);' : ''}
        outgoingLight = mix(outgoingLight, lamp, bm.b);
        float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
        float ghost = clamp(0.035 + rim * 0.42 + bm.g * 0.22 + bm.b * 0.9, 0.0, 1.0);
        outgoingLight = mix(outgoingLight, mix(outgoingLight * 0.5, uVolt, 0.35 + rim * 0.35), uXray * (1.0 - bm.b));
        diffuseColor.a = mix(1.0, ghost, uXray);
        #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey = () => (masks ? 'voltio-shell-masks' : 'voltio-shell')
  return mat
}

/** Cria os materiais da carroceria e liga o raio-x deles ao estado do scroll. */
export function useShellMaterials(state: XrayState, options: () => ShellOptions[]) {
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- as opções são fixas por veículo
  const mats = useMemo(() => options().map(createShellMaterial), [])
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats])
  useFrame(() => {
    for (const m of mats) {
      m.userData.xray.value = state.xray
      m.depthWrite = state.xray < 0.5
    }
  })
  return mats
}

/** Interior dos veículos: só o contorno, para não esconder a bateria. */
export const CABIN = createShellMaterial({ color: '#43524c', roughness: 0.7, metalness: 0, clearcoat: 0 })
CABIN.userData.xray.value = 1
CABIN.depthWrite = false
