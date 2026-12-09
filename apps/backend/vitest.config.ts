import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        reporters: ['default', ['github-actions', { jobSummary: { enabled: false } }]],
        include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
        allowOnly: !process.env.CI,
        passWithNoTests: false,
        environment: 'node',
        env: {
            NODE_ENV: 'test',
            APP_URL: 'http://localhost:5173',
            MAIL_TYPE: 'LOG',
            JWT_SECRET: 'test-only-secret-not-for-production-123456789',
            DB_HOST: '127.0.0.1',
            DB_PORT: '5432',
            DB_USERNAME: 'test',
            DB_PASSWORD: 'test',
            DB_DATABASE: 'deskelio_test',
            DB_AUTO_SYNC: 'false',
            PORT: '3000',
            WEB_ORIGINS: 'http://localhost:5173',
            TRUST_PROXY: ''
        },
        clearMocks: true,
        restoreMocks: true
    }
});
