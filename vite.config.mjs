import { defineConfig } from 'vite';
import { readLinks } from './scripts/validate-links.mjs';

export default defineConfig({
  base: '/Lehrertafel/',
  build: { assetsInlineLimit: 0 },
  plugins: [{
    name: 'tafelzeit-linkpruefung',
    apply: 'build',
    buildStart() {
      try {
        readLinks();
      } catch (error) {
        this.error(error.message);
      }
    },
  }],
});
