import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const backend = process.env.VITE_PROXY_BACKEND || 'http://127.0.0.1:8000'
const rutasBackend = [
  '/api', '/vehiculos', '/inspecciones', '/mantenimientos',
  '/stats', '/reportes', '/entregas', '/uploads', '/health',
]

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: Object.fromEntries(
      rutasBackend.map((ruta) => [ruta, { target: backend, changeOrigin: false }]),
    ),
  },
})