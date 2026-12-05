import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import path from 'path'

export default defineConfig({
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
