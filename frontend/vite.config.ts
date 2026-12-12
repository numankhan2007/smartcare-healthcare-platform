import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

import type { ProxyOptions } from 'vite';

function createDevProxy(target: string): ProxyOptions {
  return {
    target,
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq, req) => {
        const origin = req.headers.origin;
        const host = req.headers.host;
        if (origin && host && (origin === `http://${host}` || origin === `https://${host}`)) {
          proxyReq.setHeader('origin', 'http://localhost:5173');
        }
      });
    },
  };
}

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
      '/api/v1/auth': createDevProxy('http://localhost:8081'),
      '/api/v1/users': createDevProxy('http://localhost:8081'),
      '/api/v1/admin': createDevProxy('http://localhost:8081'),
      '/api/v1/patients': createDevProxy('http://localhost:8080'),
      '/api/v1/hospitals': createDevProxy('http://localhost:8080'),
      '/api/v1/doctors': createDevProxy('http://localhost:8080'),
      '/api/v1/caretakers': createDevProxy('http://localhost:8080'),
      '/api/v1/sos': createDevProxy('http://localhost:8084'),
      '/api/v1/diet': createDevProxy('http://localhost:8080'),
      '/api/v1/ai': createDevProxy('http://localhost:8000'),
      '/api/v1/gateway': createDevProxy('http://localhost:8080'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
});
