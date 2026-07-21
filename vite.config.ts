import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
export default defineConfig({
  plugins: [preact()],
  base: '/daily-2026-07-21-trust-relief-mill/',
  build: { target: 'es2022' },
});
