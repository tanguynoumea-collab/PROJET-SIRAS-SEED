/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { annexeDev } from './scripts/dev/annexeDev';

export default defineConfig({
  plugins: [react(), annexeDev()],
  base: './',
  build: { target: 'es2022', sourcemap: false, outDir: 'dist' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts', 'scripts/**/*.test.ts'],
    passWithNoTests: true,
    // La fixture v2 (14,5 Mo de XML) rend les tests lourds quand toute la suite tourne en parallèle :
    // délais relevés pour éviter les faux échecs sous charge (cycle 2, phase 7).
    testTimeout: 120000,
    hookTimeout: 60000,
  },
});
