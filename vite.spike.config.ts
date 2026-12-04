import { defineConfig } from 'vite';

export default defineConfig({
  root: 'spike',
  base: './',
  build: {
    outDir: process.env.SPIKE_OUT,
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
  },
  define: { __SPIKE_VERSION__: JSON.stringify(Number(process.env.SPIKE_VERSION ?? '1')) },
});
