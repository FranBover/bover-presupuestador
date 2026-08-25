import { LISTA_CUADERNO } from '../motor/motor.ts'
import { nuevoId, type BaseBover } from './db.ts'
import type { Acabado, ListaPreciosGuardada } from './tipos.ts'

// Las semillas son idempotentes: si ya hay datos, no los pisan. Abrir la app
// dos veces no puede duplicar la lista ni volver los precios a junio de 2025.

export const VERSION_INICIAL = 1

export function listaSemilla(): Omit<ListaPreciosGuardada, 'id'> {
  return {
    version: VERSION_INICIAL,
    vigenteDesde: LISTA_CUADERNO.vigenteDesde,
    nota: 'Lista del cuaderno, junio de 2025',
    // Copia profunda: la constante del motor no se toca desde la base.
    items: structuredClone(LISTA_CUADERNO.items),
  }
}

// Los cuatro del prototipo 3D, que son los unicos que existen. El catalogo real
// no esta relevado: PREGUNTAS-FERNANDO pide los nombres comerciales y a que
// gama pertenece cada uno.
//
// codigoPrecio de los tres revestidos apunta a placa_revestida_a, y eso es una
// suposicion: no sabemos a que gama pertenece cada acabado. Va marcado en el
// dato con confianzaPrecio, no solo en un comentario, porque CLAUDE.md pide que
// la interfaz sea honesta sobre que esta confirmado y que no, y eso arranca en
// el modelo.
export function acabadosSemilla(): Omit<Acabado, 'id'>[] {
  return [
    {
      nombre: 'Blanco liso',
      colorHex: '#F2F1ED',
      esBlanco: true,
      codigoPrecio: 'placa_blanca',
      confianzaPrecio: 'confirmado',
      origen: 'Prototipo 3D. El blanco liso es el unico acabado que no tiene gama',
    },
    {
      nombre: 'Roble dakar',
      colorHex: '#A87F4E',
      esBlanco: false,
      codigoPrecio: 'placa_revestida_a',
      confianzaPrecio: 'inferido',
      origen:
        'Prototipo 3D, y el unico que aparece en material real: exterior del trabajo de Milla Norma, ANALISIS-CUADERNO 5. La gama es suposicion',
    },
    {
      nombre: 'Nogal',
      colorHex: '#6B4A32',
      esBlanco: false,
      codigoPrecio: 'placa_revestida_a',
      confianzaPrecio: 'inferido',
      origen: 'Prototipo 3D. La gama es suposicion',
    },
    {
      nombre: 'Grafito',
      colorHex: '#3C3C3E',
      esBlanco: false,
      codigoPrecio: 'placa_revestida_a',
      confianzaPrecio: 'inferido',
      origen: 'Prototipo 3D. La gama es suposicion',
    },
  ]
}

/**
 * Deja la base usable la primera vez. Si ya hay datos no toca nada.
 * Devuelve que se sembro, para poder afirmarlo en un test.
 */
export async function sembrar(db: BaseBover): Promise<{
  listaPrecios: boolean
  acabados: boolean
}> {
  const sembrado = { listaPrecios: false, acabados: false }

  await db.transaction('rw', db.listasPrecios, db.acabados, async () => {
    if ((await db.listasPrecios.count()) === 0) {
      await db.listasPrecios.add({ id: nuevoId(), ...listaSemilla() })
      sembrado.listaPrecios = true
    }
    if ((await db.acabados.count()) === 0) {
      await db.acabados.bulkAdd(acabadosSemilla().map((a) => ({ id: nuevoId(), ...a })))
      sembrado.acabados = true
    }
  })

  return sembrado
}
