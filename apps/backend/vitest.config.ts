import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        reporters: ['default', ['github-actions', { jobSummary: { enabled: false } }]],
        include: ['tests/**/*.test.ts'],
        environment: 'node',
        clearMocks: true,
        restoreMocks: true
    }
});
