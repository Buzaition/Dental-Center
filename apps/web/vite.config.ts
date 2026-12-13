import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = `http://127.0.0.1:${process.env.API_PORT ?? 3001}`;
const proxy = { '/api': { target: api } };
const devOrigin = new URL(process.env.APP_ORIGIN ?? 'http://localhost:5173');

export default defineConfig(({ mode }) => {
  const mock = mode === 'prototype';
  return {
    plugins: [react(), tailwind(), {
      name: 'dental-prototype-entry',
      transformIndexHtml: {
        order: 'pre',
        handler: html => mock ? html.replace('/src/main.tsx', '/src/prototype-entry.tsx')
          .replace('تسجيل الدخول | مركز الأسنان', 'مركز الأسنان | العرض التفاعلي') : html,
      },
    }],
    build: mock ? { outDir: 'dist-prototype' } : undefined,
    server: { host: mock ? 'localhost' : devOrigin.hostname, port: mock ? 5174 : 5173, proxy: mock ? undefined : proxy, strictPort: true },
    preview: { port: mock ? 4174 : 4173, proxy: mock ? undefined : proxy, strictPort: true },
  };
});
