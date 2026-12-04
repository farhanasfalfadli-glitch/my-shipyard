/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Layar Galangan/Keuangan dimuat lazy; pra-bundel agar dev server tidak reload di tengah game.
  optimizeDeps: { include: ['pixi.js', 'recharts'] },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
  },
});
