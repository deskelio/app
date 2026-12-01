import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        reporters: ['default', ['github-actions', { jobSummary: { enabled: false } }]],
        include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
        allowOnly: !process.env.CI,
        passWithNoTests: false,
        environment: 'node',
        clearMocks: true,
        restoreMocks: true
    }
});
