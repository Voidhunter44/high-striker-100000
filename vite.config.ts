import { defineConfig } from 'vite';
// Flat output into docs/ so GitHub Pages can serve it from a branch folder.
export default defineConfig({ base: './', build: { target: 'es2020', outDir: 'docs', assetsDir: '', emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'game-[hash].js', chunkFileNames: '[name]-[hash].js', manualChunks: (id) => (id.includes('node_modules') ? 'pixi' : undefined) } } } });
