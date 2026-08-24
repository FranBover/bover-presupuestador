import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// El preset minimal-2023 genera el maskable y el apple-touch con padding 0.3
// y fondo blanco. La fuente es la marca sobre verde a sangre, asi que ese
// default deja un rectangulo verde flotando en un marco blanco, y en iOS el
// icono ya viene recortado en squircle encima. Padding 0 y fondo verde.
const VERDE = '#0C6C3C'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: {
      sizes: [512],
      padding: 0,
      resizeOptions: { fit: 'contain', background: VERDE },
    },
    apple: {
      sizes: [180],
      padding: 0,
      resizeOptions: { fit: 'contain', background: VERDE },
    },
  },
  images: ['public/icono-fuente.png'],
})
