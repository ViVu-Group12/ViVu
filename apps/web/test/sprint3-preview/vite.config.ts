import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { reviewStyle } from '../maps-review/fixtures';

const web = fileURLToPath(new URL('../../', import.meta.url));
const dependencies = fileURLToPath(new URL('../../../../node_modules', import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL('./', import.meta.url)),
  envDir: false,
  publicDir: false,
  define: {
    'import.meta.env.VITE_GOONG_MAPTILES_KEY': JSON.stringify('local-sprint3-preview'),
  },
  server: {
    host: '127.0.0.1',
    port: 5181,
    strictPort: true,
    cors: false,
    fs: {
      allow: [web, dependencies],
      deny: ['**/.env', '**/.env.*', '**/.git/**', '**/.local/**', '**/*.{crt,pem,key}'],
    },
  },
  plugins: [
    react(),
    {
      name: 'sprint3-explore-preview-style',
      transform(code, id) {
        if (id.replaceAll('\\', '/').endsWith('/src/map/VietnamMap.tsx')) {
          return code.replace(
            'https://tiles.goong.io/assets/goong_map_web.json',
            '/preview/goong-style.json',
          );
        }
      },
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const url = new URL(request.url ?? '/', 'http://127.0.0.1:5181');
          if (url.pathname === '/preview/goong-style.json') {
            response.statusCode = 200;
            response.setHeader('Content-Type', 'application/json');
            response.end(JSON.stringify(reviewStyle));
            return;
          }
          next();
        });
      },
    },
  ],
});
