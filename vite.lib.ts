import { defineConfig } from 'vite'
export default defineConfig({
  build: {
    lib: { entry: 'src/entry.ts', formats: ['es'], fileName: 'index', cssFileName: 'style' },
    rolldownOptions: { external: ['react', 'react/jsx-runtime', 'react-dom', 'three/webgpu', 'three/tsl'] },
  },
})
