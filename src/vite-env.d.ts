/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/**
 * Hash corto del commit y fecha del build. Lo sustituye `define` en
 * `vite.config.ts` al compilar; ver ahi por que existe.
 */
declare const __VERSION_DEL_BUILD__: string
