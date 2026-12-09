import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import path from 'path'

const buildDate = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Paris',
        year: '2-digit',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(new Date()).map(({ type, value }) => [type, value])
);

export default defineConfig({
    define: {
        __BUILD_VERSION__: JSON.stringify(`v${buildDate.year}.${buildDate.month}.${buildDate.day}`),
        __BUILD_NUMBER__: JSON.stringify(`${buildDate.hour}${buildDate.minute}${buildDate.second}`)
    },
    plugins: [
        react(),
        tailwindcss(),
        babel({
            presets: [reactCompilerPreset()]
        })
    ],
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src')
        }
    },
    build: {
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        // Cache Three's core separately from the lazy WebGL scene.
                        // Neither chunk is needed by the shell or other mini-apps.
                        { name: 'three-core', test: /[/\\]three[/\\]build[/\\]three\.core\.js$/ }
                    ]
                }
            }
        }
    }
});
