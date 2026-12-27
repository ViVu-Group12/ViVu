import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { demoPlaces, reviewStyle } from './fixtures';

const web = fileURLToPath(new URL('../../', import.meta.url));
const dependencies = fileURLToPath(new URL('../../../../node_modules', import.meta.url));
export default defineConfig({
  root: fileURLToPath(new URL('./', import.meta.url)),
  envDir: false,
  publicDir: false,
  define: { 'import.meta.env.VITE_GOONG_MAPTILES_KEY': JSON.stringify('local-review-placeholder') },
  server: {
    host: '127.0.0.1',
    port: 5180,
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
      name: 'local-map-review-fixtures',
      transform(code, id) {
        if (id.replaceAll('\\', '/').endsWith('/src/map/VietnamMap.tsx')) {
          return code.replace(
            'https://tiles.goong.io/assets/goong_map_web.json',
            '/review/goong-style.json',
          );
        }
      },
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const url = new URL(request.url ?? '/', 'http://127.0.0.1:5180');
          let path: string;
          try {
            path = decodeURIComponent(url.pathname);
          } catch {
            response.statusCode = 400;
            response.end();
            return;
          }
          if (/(^|\/)(\.env(?:[./]|$)|\.local(?:\/|$)|\.git(?:\/|$))/i.test(path)) {
            response.statusCode = 404;
            response.end();
            return;
          }
          const json = (status: number, data: unknown) => {
            response.statusCode = status;
            response.setHeader('Content-Type', 'application/json');
            response.end(JSON.stringify(data));
          };
          if (url.pathname === '/review/goong-style.json') return json(200, reviewStyle);
          if (url.pathname === '/api/v1/maps/places') {
            if (request.method !== 'GET') return json(405, { message: 'Read-only local review.' });
            if (url.searchParams.get('category') !== 'all')
              return json(400, { message: 'Category filters are disabled.' });
            const query = (url.searchParams.get('q') ?? '').trim().toLowerCase();
            if (query === 'error') return json(500, { message: 'Simulated review error.' });
            return json(200, {
              source: 'Goong',
              items: demoPlaces.filter((place) =>
                `${place.name} ${place.address}`.toLowerCase().includes(query),
              ),
            });
          }
          if (url.pathname.startsWith('/api/v1/maps/places/')) {
            const place = demoPlaces.find(
              (item) =>
                item.id === decodeURIComponent(url.pathname.slice('/api/v1/maps/places/'.length)),
            );
            return json(place ? 200 : 404, place ?? { message: 'No demo place found.' });
          }
          if (url.pathname.startsWith('/api/'))
            return json(404, {
              message: 'Only map search fixtures are available in local review.',
            });
          next();
        });
      },
    },
  ],
});
