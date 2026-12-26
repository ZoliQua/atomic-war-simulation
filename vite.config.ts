import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    target: 'es2022',
    // deck.gl and luma.gl alone are ~960 kB (266 kB gzipped); the app's own code is a separate chunk.
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        // The rendering libraries change rarely: in their own chunk they stay cached across app releases.
        codeSplitting: {
          groups: [{ name: 'vendor-gl', test: /node_modules[\\/]@(deck\.gl|luma\.gl|loaders\.gl|math\.gl|probe\.gl)[\\/]/ }],
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
