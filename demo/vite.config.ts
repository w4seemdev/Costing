import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { catalogErrorStatus } from './src/catalogLoading.ts';

const mixFixture: Plugin = {
  name: 'local-mix-fixture',
  apply: 'serve',
  configureServer(server) {
    const fixturePath = resolve(server.config.root, '../fixtures/mix.json');

    server.middlewares.use((request, response, next) => {
      if (request.method !== 'GET' || request.url !== '/api/mix') {
        next();
        return;
      }

      response.setHeader('Cache-Control', 'no-store');
      void readFile(fixturePath).then(
        (body) => {
          response.setHeader('Content-Type', 'application/json; charset=utf-8');
          response.end(body);
        },
        (error: unknown) => {
          response.statusCode = catalogErrorStatus(error);
          response.end();
        },
      );
    });
  },
};

export default defineConfig({
  envDir: false,
  plugins: [react(), mixFixture],
  server: { fs: { allow: ['.', '../src', '../node_modules'] } },
});
