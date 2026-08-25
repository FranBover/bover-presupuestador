# Presupuestador de muebles — Bover Maderas

Contexto completo del proyecto. Fase de especificacion terminada,
listo para empezar a desarrollar.

## Por donde empezar

| Archivo | Que es |
|---|---|
| `CLAUDE.md` | Instrucciones permanentes. Va en la raiz del repo. |
| `ESPECIFICACION.md` | Documento de referencia completo |
| `BACKLOG.md` | Ocho hitos ordenados |
| `ANALISIS-CUADERNO.md` | De donde salio cada numero |
| `PREGUNTAS-FERNANDO.md` | Lo que falta relevar |

## Codigo ya escrito

- `src/motor/` — motor de calculo. 14 tests en `src/motor/motor.test.ts`,
  que corren con `npm test` junto a los 2 de rutas: 16 en total.
- `vista-previa-3d.html` — prototipo de la vista 3D (necesita `motor.js` al lado)
- `recursos/originales/logo-bover-maderas-transparente.png` — el logotipo
  completo. PNG real, 1008 × 381, con alfa. Es el unico sin degradar y el
  que va en el encabezado del PDF del hito 4.
- `public/icono-fuente.png` — la marca sobre verde a sangre, 1024 × 1024.
  Fuente de los seis iconos de la PWA.
- `src/recursos/icono-fuente-blanco.png` — la marca sobre blanco

## Estado

Cerrado: relevamiento, modelo de datos, reglas de negocio, motor, vista 3D.

Pendiente: precios reales, calibracion del corte contra el cuaderno,
y toda la aplicacion.

Colores de marca: verde `#0C6C3C`, marron `#3C1808`.

## Como levantar el proyecto

Hace falta Node 22 o superior (`.nvmrc` fija la version).

```bash
npm install          # una sola vez
npm run dev          # servidor de desarrollo en http://localhost:5173
```

| Comando | Que hace |
|---|---|
| `npm run dev` | Servidor de desarrollo, con el service worker activo |
| `npm run build` | Chequea tipos y compila a `dist/` |
| `npm run preview` | Sirve `dist/` como en produccion |
| `npm run typecheck` | `tsc --noEmit`, sin compilar |
| `npm run lint` | ESLint, falla ante la primera advertencia |
| `npm run format` | Prettier sobre el codigo, motor incluido; no toca los `.md` |
| `npm test` | Vitest. Tienen que dar 16 en verde |
| `npm run generar-iconos` | Regenera los iconos de la PWA desde `public/icono-fuente.png` |

Los iconos ya estan generados y versionados. Solo hay que volver a correr
`npm run generar-iconos` si cambia `public/icono-fuente.png`.

La variante blanca del icono esta en `src/recursos/` y el logotipo del PDF en
`recursos/originales/`, los dos fuera de `public/` para que el service worker
no los precachee.
