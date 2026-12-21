import { create } from 'zustand'

export const COLORS = [
  { id: 'grafite', name: 'Grafite', hex: '#2a302d' },
  { id: 'gelo', name: 'Branco gelo', hex: '#e9eeeb' },
  { id: 'volt', name: 'Verde volt', hex: '#2fd98b' },
  { id: 'areia', name: 'Areia', hex: '#c9b79a' },
] as const

export const FINISHES = [
  { id: 'fosco', name: 'Fosco', roughness: 0.75, metalness: 0.05 },
  { id: 'acetinado', name: 'Acetinado', roughness: 0.4, metalness: 0.35 },
  { id: 'metalico', name: 'Metálico', roughness: 0.22, metalness: 0.85 },
] as const

export const POWERS = [
  { id: '7', name: '7,4 kW', kw: 7.4, detail: 'Monofásico, ideal para casa', price: 3490, kmPerHour: 40 },
  { id: '11', name: '11 kW', kw: 11, detail: 'Trifásico, casa e condomínio', price: 4290, kmPerHour: 60 },
  { id: '22', name: '22 kW', kw: 22, detail: 'Trifásico, empresas e frotas', price: 5890, kmPerHour: 120 },
] as const

export const FOCUS = [
  { id: 'geral', name: 'Visão geral' },
  { id: 'display', name: 'Display' },
  { id: 'conector', name: 'Conector' },
  { id: 'base', name: 'Fixação' },
] as const

export type ColorId = (typeof COLORS)[number]['id']
export type FinishId = (typeof FINISHES)[number]['id']
export type PowerId = (typeof POWERS)[number]['id']
export type FocusId = (typeof FOCUS)[number]['id']

type ConfigState = {
  color: ColorId
  finish: FinishId
  power: PowerId
  focus: FocusId
  setColor: (c: ColorId) => void
  setFinish: (f: FinishId) => void
  setPower: (p: PowerId) => void
  setFocus: (f: FocusId) => void
}

export const useConfigurator = create<ConfigState>((set) => ({
  color: 'grafite',
  finish: 'acetinado',
  power: '11',
  focus: 'geral',
  setColor: (color) => set({ color }),
  setFinish: (finish) => set({ finish }),
  setPower: (power) => set({ power }),
  setFocus: (focus) => set({ focus }),
}))

export const getColor = (id: ColorId) => COLORS.find((c) => c.id === id)!
export const getFinish = (id: FinishId) => FINISHES.find((f) => f.id === id)!
export const getPower = (id: PowerId) => POWERS.find((p) => p.id === id)!
