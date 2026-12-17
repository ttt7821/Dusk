import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

// The app uses JavaScript. Skip the local workerd launch used to generate declarations.
export default defineConfig({ build: { target: 'es2020' }, plugins: [cloudflare({ types: { generate: false } })] })
