import { useEffect, type RefObject } from 'react'

// Los tres mecanismos que hacen que una barra fija abajo conviva con el
// teclado de iOS. Viven aca, sueltos de la pantalla, porque la pantalla 4 lleva
// la barra de total en vivo y es la misma estructura.
//
// Se llaman useX y no usarX, contra el resto del vocabulario del proyecto,
// porque react-hooks/rules-of-hooks reconoce los hooks propios por el prefijo
// "use" y en castellano no los ve. El prefijo es una marca del protocolo de
// React, como el on de los manejadores, no vocabulario del dominio.

/** Alto real de la barra, medido. La usa el contenido para no quedar tapado. */
export const VAR_ALTO_BARRA = '--alto-barra'

/** Cuanto del viewport tapa el teclado. La barra se apoya arriba de eso. */
export const VAR_TECLADO = '--teclado'

/**
 * Por debajo de esto no es el teclado: es la barra de Safari apareciendo o
 * escondiendose, que tambien mueve el visualViewport unos 50 px.
 *
 * El teclado numerico de iPhone es el mas bajo y ronda los 215 px, asi que 100
 * deja margen de los dos lados. **Es un numero para verificar en el telefono.**
 */
export const UMBRAL_TECLADO = 100

function ponerVariable(nombre: string, valor: string) {
  document.documentElement.style.setProperty(nombre, valor)
}

/**
 * Mide la barra con un ResizeObserver y escribe su alto en una variable CSS.
 *
 * Reemplaza al espaciador de 96 px puesto a ojo de la tarea 2.3, que se rompia
 * en cuanto la barra crecia: por ejemplo al abrirse una confirmacion adentro.
 * Ahora el espacio lo decide la barra misma.
 */
export function useAltoDeBarra(referencia: RefObject<HTMLElement | null>, hayBarra: boolean) {
  useEffect(() => {
    const elemento = referencia.current
    if (!hayBarra || !elemento) {
      ponerVariable(VAR_ALTO_BARRA, '0px')
      return
    }

    const medir = () =>
      ponerVariable(VAR_ALTO_BARRA, `${elemento.getBoundingClientRect().height}px`)
    medir()

    // Sin ResizeObserver se mide una vez y listo. Safari lo tiene desde 13.1,
    // asi que en el telefono de Fernando no falta, pero quedarse sin medir es
    // un espaciador desactualizado y tirar es la pantalla en blanco. Ademas es
    // lo que permite montar el componente en jsdom, que no lo trae.
    if (typeof ResizeObserver === 'undefined') return

    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => {
      observador.disconnect()
      ponerVariable(VAR_ALTO_BARRA, '0px')
    }
  }, [referencia, hayBarra])
}

/**
 * Sube la barra cuando abre el teclado.
 *
 * El meta de viewport pide `interactive-widget=resizes-content`, que en los
 * navegadores que lo soportan achica el viewport de layout y deja la barra
 * arriba del teclado sola, sin JavaScript. **Safari de iOS no lo soporta**: su
 * comportamiento es el de `resizes-visual`, o sea que achica el viewport visual
 * y deja el de layout igual, con lo cual una barra en `fixed; bottom: 0` queda
 * detras del teclado.
 *
 * Por eso ademas se escucha `visualViewport`, que es el unico lugar donde
 * Safari cuenta la verdad. Donde el meta funciona, `tapado` da 0 y esto no
 * hace nada: los dos caminos conviven sin pelearse.
 */
export function useTeclado() {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return

    const actualizar = () => {
      // Lo que queda tapado ABAJO. offsetTop entra en la cuenta porque Safari
      // desplaza la pagina por su cuenta al abrir el teclado.
      const tapado = window.innerHeight - vv.height - vv.offsetTop
      ponerVariable(VAR_TECLADO, tapado > UMBRAL_TECLADO ? `${Math.round(tapado)}px` : '0px')
    }

    actualizar()
    vv.addEventListener('resize', actualizar)
    vv.addEventListener('scroll', actualizar)
    return () => {
      vv.removeEventListener('resize', actualizar)
      vv.removeEventListener('scroll', actualizar)
      ponerVariable(VAR_TECLADO, '0px')
    }
  }, [])
}

/**
 * Al enfocar un campo, lo deja centrado en lo que queda visible.
 *
 * Safari hace su propio scroll al abrir el teclado, pero apunta a dejar el
 * campo apenas arriba del teclado, que es justo donde esta la barra. Centrarlo
 * lo saca de ahi.
 */
export function useCentrarAlEnfocar(esperaMs = 300) {
  useEffect(() => {
    const alEnfocar = (evento: FocusEvent) => {
      const objetivo = evento.target
      if (!(objetivo instanceof HTMLElement)) return
      if (!objetivo.matches('input, textarea, select')) return

      // Se espera a que el teclado termine de abrir. Antes de eso el viewport
      // todavia es el de pantalla completa y el centrado queda donde no va.
      setTimeout(() => {
        objetivo.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }, esperaMs)
    }

    document.addEventListener('focusin', alEnfocar)
    return () => document.removeEventListener('focusin', alEnfocar)
  }, [esperaMs])
}
