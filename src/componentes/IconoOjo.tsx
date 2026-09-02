/**
 * Ojo abierto o tachado, para los botones que colapsan un panel flotante. Lo
 * usan Escena3D (el panel de despiece/aislar/puertas) y Cuerpos (el panel de
 * secciones) — un SVG en linea compartido y no una libreria de iconos, que no
 * vale la pena por un dibujo de diez lineas.
 */
export function IconoOjo({ abierto }: { abierto: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2 12c2.4-4.4 6-6.6 10-6.6s7.6 2.2 10 6.6c-2.4 4.4-6 6.6-10 6.6S4.4 16.4 2 12Z" />
      <circle cx="12" cy="12" r="2.6" />
      {!abierto && <path d="M3 3l18 18" />}
    </svg>
  )
}
