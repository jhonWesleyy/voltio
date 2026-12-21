import { create } from 'zustand'
import { gsap, prefersReducedMotion } from '../lib/gsap'
import { motion } from '../lib/motion'

/** Pausa global dos movimentos contínuos (WCAG 2.2.2). Começa pausada com movimento reduzido. */
type PlaybackState = { paused: boolean; toggle: () => void }

export const usePlayback = create<PlaybackState>((set) => ({
  paused: prefersReducedMotion(),
  toggle: () => set((s) => ({ paused: !s.paused })),
}))

gsap.ticker.add((_time, deltaMs) => {
  if (!usePlayback.getState().paused) motion.idleTime += deltaMs / 1000
})
