import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          leaflet: ['leaflet'],
          router: ['react-router-dom'],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api/v1/auth': 'http://localhost:8081',
      '/api/v1/users': 'http://localhost:8081',
      '/api/v1/patients': 'http://localhost:8080',
      '/api/v1/hospitals': 'http://localhost:8080',
      '/api/v1/doctors': 'http://localhost:8080',
      '/api/v1/caretakers': 'http://localhost:8080',
      '/api/v1/sos': 'http://localhost:8084',
      '/api/v1/diet': 'http://localhost:8080',
      '/api/v1/ai': 'http://localhost:8000',
      '/api/v1/gateway': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
});
