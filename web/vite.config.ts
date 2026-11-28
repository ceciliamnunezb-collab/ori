import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En desarrollo, todo lo que empieza con /api se reenvía a la API de NestJS
// (localhost:3000) sin el prefijo. Así el navegador habla con un solo origen
// y no hace falta configurar CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (ruta) => ruta.replace(/^\/api/, ''),
      },
    },
  },
})
