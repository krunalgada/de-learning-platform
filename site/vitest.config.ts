import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    // check.py tests start Python several times each; under a full parallel run on
    // Windows that can pass Vitest's 5 s default.
    testTimeout: 30_000,
  },
});
