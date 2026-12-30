import { defineConfig } from 'vite';

// target: phones from about 2020. The map is big on purpose, so no size warning below 1.5 MB.
export default defineConfig({ build: { target: 'es2020', chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 }, json: { stringify: true } });
