import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

const fundo = '#F6C7D0'

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    // O iOS não aceita transparência no ícone do ecrã principal
    apple: {
      ...minimal2023Preset.apple,
      resizeOptions: { background: fundo, fit: 'contain' },
    },
    maskable: {
      ...minimal2023Preset.maskable,
      resizeOptions: { background: fundo, fit: 'contain' },
    },
  },
  images: ['public/icon.svg'],
})
