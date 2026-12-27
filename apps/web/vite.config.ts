/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const web = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig({
  envDir: resolve(web, '../..'),
  optimizeDeps: { exclude: ['maplibre-gl'] },
  plugins: [
    react(),
    {
      name: 'private-path-denial',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          let path: string;
          try {
            path = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname);
          } catch {
            response.statusCode = 400;
            response.end();
            return;
          }
          if (
            /(^|\/)(\.env(?:[./]|$)|\.local(?:\/|$)|\.git(?:\/|$))/.test(path) ||
            /^\/(apps\/api|specs|server)\//.test(path) ||
            ['/package.json', '/package-lock.json', '/AGENT.md', '/AGENTS.md'].includes(path)
          ) {
            response.statusCode = 404;
            response.end();
            return;
          }
          next();
        });
      },
    },
  ],
  test: { globals: true, environment: 'happy-dom', setupFiles: './test/setup.ts' },
  server: {
    cors: false,
    fs: {
      strict: true,
      allow: [web, resolve(web, '../../node_modules')],
      deny: ['**/.env', '**/.env.*', '**/.local/**', '**/.git/**', '**/*.{pem,key,crt}'],
    },
    proxy: { '/api': { target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:3000' } },
  },
});
