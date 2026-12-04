import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      // Local dev proxy so the client can call the same /api/generate-job
      // endpoint it will call in production on Vercel.
      '/api': 'http://localhost:3000',
    },
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
});
