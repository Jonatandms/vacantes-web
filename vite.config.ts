import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // En local no hay backend propio: /api (proxy de Google Maps) y /data
    // (centros.json) se sirven desde el despliegue real.
    proxy: {
      '/api': 'https://vacantes.jdmdeveloper.dev',
      '/data': 'https://vacantes.jdmdeveloper.dev',
    },
  },
})
