import { bindings, defineConfig, exports } from 'cf/config'

const workerName = 'dusk'

export default defineConfig({
  worker: {
    name: workerName,
    entrypoint: './src/worker.mjs',
    compatibilityDate: '2026-12-16',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: true,
    assets: { runWorkerFirst: ['/api', '/account', '/look', '/look/*'] },
    env: {
      ASSETS: bindings.assets(),
      DUSK_STORE: bindings.durableObject({ worker: workerName, exportName: 'DuskStore' }),
    },
    exports: { DuskStore: exports.durableObject({ storage: 'sqlite' }) },
  },
})
