import {ocrAssets} from './ocrAssets.js';
import { localProviders } from './localProviders.js'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({mode}) => ({
  plugins: [ocrAssets(), react(), tailwindcss(), localProviders(loadEnv(mode, process.cwd(), ''))],
  envPrefix: 'VITE_PUBLIC_',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react')) return 'vendor-react';
            if (id.includes('lucide-react')) return 'vendor-icons';
          }
        }
      }
    }
  }
}))
