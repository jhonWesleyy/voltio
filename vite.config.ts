import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  test: {
    // os testes de componente pedem o jsdom no topo do próprio arquivo
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
