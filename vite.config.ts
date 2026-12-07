import { defineConfig } from 'vite';
// Flat output into docs/ so GitHub Pages can serve it from a branch folder.
export default defineConfig({ base: './', build: { target: 'es2020', outDir: 'docs', assetsDir: '', emptyOutDir: true } });
