// fake-indexeddb/auto instala los globales que Dexie necesita. Con esto alcanza
// para correr en environment: 'node', sin pasar Vitest a jsdom.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { crearBase, nuevoId, type BaseBover } from './db.ts'
import { estaCongelado } from './tipos.ts'

let db: BaseBover
let n = 0

beforeEach(async () => {
  // Una base por test, para que no se pisen entre si.
  db = crearBase(`bover-prueba-${++n}`)
  await db.open()
})

describe('esquema', () => {
  test('la base abre con las cuatro tablas de la version 1', () => {
    expect(db.verno).toBe(1)
    expect(db.tables.map((t) => t.name).sort()).toStrictEqual([
      'acabados',
      'clientes',
      'listasPrecios',
      'presupuestos',
    ])
  })

  test('la version de la lista de precios es un indice unico', async () => {
    const fila = { version: 1, vigenteDesde: '2025-06-01', nota: 'x', items: {} }
    await db.listasPrecios.add({ id: nuevoId(), ...fila })
    await expect(db.listasPrecios.add({ id: nuevoId(), ...fila })).rejects.toThrow()
  })

  test('nuevoId da identificadores distintos', () => {
    const ids = new Set(Array.from({ length: 100 }, nuevoId))
    expect(ids.size).toBe(100)
  })

  test('solo el borrador se recalcula; los otros tres estan congelados', () => {
    expect(estaCongelado('borrador')).toBe(false)
    expect(estaCongelado('enviado')).toBe(true)
    expect(estaCongelado('aceptado')).toBe(true)
    expect(estaCongelado('rechazado')).toBe(true)
  })
})
