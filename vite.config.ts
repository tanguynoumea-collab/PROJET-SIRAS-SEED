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
    testTimeout: 30000,
  },
});
