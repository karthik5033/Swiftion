import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const THREE_PKGS = new Set([
  'three',
  '@react-three/fiber',
  '@react-three/drei',
  'three-stdlib',
  'postprocessing',
])

const REACT_PKGS = new Set([
  'react',
  'react-dom',
  'react-router',
  'react-router-dom',
  'scheduler',
])

function getPackageName(id: string): string | null {
  const normalized = id.replace(/\\/g, '/')
  const marker = '/node_modules/'
  const idx = normalized.lastIndexOf(marker)
  if (idx === -1) return null
  const rest = normalized.slice(idx + marker.length)
  const parts = rest.split('/')
  const raw = rest.startsWith('@') && parts.length >= 2 ? `${parts[0]}/${parts[1]}` : parts[0]
  return raw.split('?')[0] || null
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // maplibre-gl 6 loads its worker relative to its own file; pre-bundling breaks that path
  optimizeDeps: { exclude: ['maplibre-gl'] },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          const pkg = getPackageName(id)
          if (!pkg) return undefined
          if (THREE_PKGS.has(pkg)) return 'three'
          if (
            pkg === 'maplibre-gl' ||
            pkg === 'react-map-gl' ||
            pkg === 'deck.gl' ||
            pkg.startsWith('@deck.gl/') ||
            pkg.startsWith('@luma.gl/') ||
            pkg.startsWith('@loaders.gl/') ||
            pkg.startsWith('@math.gl/')
          ) {
            return 'map'
          }
          if (pkg === 'recharts' || pkg === 'victory-vendor' || pkg.startsWith('d3-')) {
            return 'charts'
          }
          if (pkg === 'framer-motion' || pkg === 'gsap') return 'motion'
          if (REACT_PKGS.has(pkg)) return 'react'
          return undefined
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': process.env.API_TARGET ?? 'http://localhost:8000',
      '/ws': {
        target: (process.env.API_TARGET ?? 'http://localhost:8000').replace(/^http/, 'ws'),
        ws: true,
      },
    },
  },
})
