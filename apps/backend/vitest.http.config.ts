import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        reporters: ['default', ['github-actions', { jobSummary: { enabled: false } }]],
        include: ['tests/http/**/*.test.mjs'],
        environment: 'node',
        fileParallelism: false,
        testTimeout: 15000,
        hookTimeout: 45000
    }
});
