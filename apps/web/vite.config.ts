import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = `http://127.0.0.1:${process.env.API_PORT ?? 3000}`;
const proxy = { '/api': { target: api } };
const devOrigin = new URL(process.env.APP_ORIGIN ?? 'http://localhost:5173');

export default defineConfig({
  plugins: [react(), tailwind()],
  server: { host: devOrigin.hostname, port: Number(devOrigin.port || 5173), proxy, strictPort: true },
  preview: { proxy, strictPort: true },
});
