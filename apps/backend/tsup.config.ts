import { defineConfig } from 'tsup';
import { replaceTscAliasPaths } from 'tsc-alias';

export default defineConfig({
    entry: ['src/**/*.ts'],
    outDir: 'build',
    format: ['esm'],
    platform: 'node',
    target: 'node24',
    bundle: false,
    splitting: false,
    clean: true,
    tsconfig: 'tsconfig.json',
    outExtension: () => ({ js: '.js' }),
    async onSuccess() {
        await replaceTscAliasPaths({
            configFile: 'tsconfig.json',
            resolveFullPaths: true,
            resolveFullExtension: '.js',
        });
    },
});
