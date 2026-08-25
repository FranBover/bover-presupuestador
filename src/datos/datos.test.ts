// fake-indexeddb/auto instala los globales que Dexie necesita. Con esto alcanza
// para correr en environment: 'node', sin pasar Vitest a jsdom.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { crearBase, nuevoId, type BaseBover } from './db.ts'
import { estaCongelado } from './tipos.ts'
import { sembrar } from './semillas.ts'
import { LISTA_CUADERNO } from '../motor/motor.ts'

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

describe('semillas', () => {
  test('siembra la lista del cuaderno como version 1 y los cuatro acabados', async () => {
    const hecho = await sembrar(db)
    expect(hecho).toStrictEqual({ listaPrecios: true, acabados: true })

    const listas = await db.listasPrecios.toArray()
    expect(listas.length).toBe(1)
    expect(listas[0].version).toBe(1)
    expect(listas[0].vigenteDesde).toBe('2025-06-01')
    expect(Object.keys(listas[0].items).length).toBe(13)

    const acabados = await db.acabados.toArray()
    expect(acabados.map((a) => a.nombre).sort()).toStrictEqual([
      'Blanco liso',
      'Grafito',
      'Nogal',
      'Roble dakar',
    ])
  })

  test('correr la semilla dos veces no duplica ni pisa nada', async () => {
    await sembrar(db)
    // Fernando edita un precio antes de que la app vuelva a abrir.
    const antes = await db.listasPrecios.toCollection().first()
    if (!antes) throw new Error('no se sembro')
    await db.listasPrecios.update(antes.id, {
      items: { ...antes.items, placa_blanca: { ...antes.items.placa_blanca, precio: 111000 } },
    })

    const segunda = await sembrar(db)
    expect(segunda).toStrictEqual({ listaPrecios: false, acabados: false })

    expect(await db.listasPrecios.count()).toBe(1)
    expect(await db.acabados.count()).toBe(4)
    const despues = await db.listasPrecios.get(antes.id)
    expect(despues?.items.placa_blanca.precio).toBe(111000)
  })

  test('la semilla no comparte objetos con la constante del motor', async () => {
    await sembrar(db)
    const fila = await db.listasPrecios.toCollection().first()
    expect(fila?.items.placa_blanca).not.toBe(LISTA_CUADERNO.items.placa_blanca)
    expect(fila?.items.placa_blanca.precio).toBe(LISTA_CUADERNO.items.placa_blanca.precio)
  })

  test('cada item tiene actualizadoEn y confianza', async () => {
    await sembrar(db)
    const fila = await db.listasPrecios.toCollection().first()
    const items = Object.values(fila?.items ?? {})
    expect(items.length).toBe(13)
    for (const i of items) {
      expect(i.actualizadoEn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(['confirmado', 'inferido', 'pendiente']).toContain(i.confianza)
    }
  })

  test('el kit esta cargado y marcado pendiente', async () => {
    await sembrar(db)
    const fila = await db.listasPrecios.toCollection().first()
    expect(fila?.items.kit.precio).toBe(100000)
    expect(fila?.items.kit.confianza).toBe('pendiente')
  })

  test('el conteo de confianza es 2 confirmados, 8 inferidos y 3 pendientes', async () => {
    await sembrar(db)
    const fila = await db.listasPrecios.toCollection().first()
    const items = Object.values(fila?.items ?? {})
    const cuenta = (c: string) => items.filter((i) => i.confianza === c).length
    expect([cuenta('confirmado'), cuenta('inferido'), cuenta('pendiente')]).toStrictEqual([2, 8, 3])
    // De los tres pendientes, dos estan en 0: zocalo y tapacantos.
    expect(
      items
        .filter((i) => i.precio === 0)
        .map((i) => i.codigo)
        .sort(),
    ).toStrictEqual(['tapacantos', 'zocalo'])
  })

  test('los acabados dicen cuanto de su precio es suposicion', async () => {
    await sembrar(db)
    const acabados = await db.acabados.toArray()
    const blanco = acabados.find((a) => a.esBlanco)
    expect(blanco?.codigoPrecio).toBe('placa_blanca')
    expect(blanco?.confianzaPrecio).toBe('confirmado')

    const revestidos = acabados.filter((a) => !a.esBlanco)
    expect(revestidos.length).toBe(3)
    for (const a of revestidos) {
      expect(a.codigoPrecio).toBe('placa_revestida_a')
      // No sabemos a que gama pertenece cada uno: va marcado en el dato.
      expect(a.confianzaPrecio).toBe('inferido')
    }
  })

  test('todo acabado apunta a un item que existe en la lista', async () => {
    await sembrar(db)
    const fila = await db.listasPrecios.toCollection().first()
    for (const a of await db.acabados.toArray()) {
      expect(Object.keys(fila?.items ?? {})).toContain(a.codigoPrecio)
    }
  })
})
