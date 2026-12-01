import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    test: {
        reporters: ['default', ['github-actions', { jobSummary: { enabled: false } }]],
        include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
        allowOnly: !process.env.CI,
        passWithNoTests: false,
        environment: 'jsdom',
        setupFiles: ['./tests/setup.ts'],
        clearMocks: true,
        restoreMocks: true
    }
});
