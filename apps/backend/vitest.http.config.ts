import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['tests/http/**/*.test.mjs'],
        environment: 'node',
        fileParallelism: false,
        testTimeout: 15000,
        hookTimeout: 45000
    }
});
