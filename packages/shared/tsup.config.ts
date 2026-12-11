import { defineConfig } from 'tsup';

export default defineConfig({
    entry: ['src/index.ts'],
    outDir: 'dist',
    format: ['esm'],
    platform: 'neutral',
    target: 'es2023',
    bundle: true,
    splitting: false,
    clean: true,
    dts: false,
    tsconfig: 'tsconfig.json',
    outExtension: () => ({ js: '.js' }),
});
