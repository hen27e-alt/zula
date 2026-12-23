import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    pool: 'forks',
  },
  resolve: {
    alias: {
      // node:sqlite is built-in in Node 22+ but vitest's vite layer can't
      // resolve it; stub it so mocked tests don't fail on import.
      'sqlite': 'node:sqlite',
    },
  },
});
