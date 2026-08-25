import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// El preset minimal-2023 genera todo con padding 0.3, y el maskable y el
// apple-touch ademas con fondo blanco. La fuente es la marca sobre verde a
// sangre, asi que ese default deja un rectangulo verde flotando en un marco
// blanco o transparente, y en iOS el icono ya viene recortado en squircle
// encima. Padding 0 y fondo verde en los seis, sin excepcion.
//
// El generador cablea el lienzo del transparent a alpha 0 e ignora ahi el
// background: lo que lo deja verde de borde a borde es el padding 0 sobre una
// fuente cuadrada, que cubre el lienzo entero. El background queda igual por
// si alguna vez la fuente deja de ser cuadrada.
const VERDE = '#0C6C3C'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    transparent: {
      sizes: [64, 192, 512],
      favicons: [[48, 'favicon.ico']],
      padding: 0,
      resizeOptions: { fit: 'contain', background: VERDE },
    },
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
