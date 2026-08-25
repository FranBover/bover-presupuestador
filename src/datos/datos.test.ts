// fake-indexeddb/auto instala los globales que Dexie necesita. Con esto alcanza
// para correr en environment: 'node', sin pasar Vitest a jsdom.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { crearBase, nuevoId, type BaseBover } from './db.ts'
import { estaCongelado, type EstadoPresupuesto, type Presupuesto } from './tipos.ts'
import {
  ajustarPorcentaje,
  borradoresDesactualizados,
  guardarVersion,
  historial,
  listaVigente,
  precioDesactualizado,
} from './listasPrecios.ts'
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

// Un presupuesto minimo, lo justo para probar el congelado.
function presupuesto(listaPreciosId: string, estado: EstadoPresupuesto = 'borrador'): Presupuesto {
  return {
    id: nuevoId(),
    clienteId: nuevoId(),
    fecha: '2026-08-25',
    estado,
    listaPreciosId,
    muebles: [],
    diasEntrega: 25,
    diasValidez: 5,
    version: 1,
  }
}

describe('versionado de la lista de precios', () => {
  beforeEach(async () => {
    await sembrar(db)
  })

  test('guardar una edicion crea UNA version, no una por campo', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')

    // La pantalla trabaja sobre una copia y toca cuatro precios de una sesion.
    const editados = structuredClone(v1.items)
    editados.placa_blanca.precio = 100000
    editados.placa_revestida_a.precio = 130000
    editados.manija.precio = 6000
    editados.fondo.precio = 40000

    await guardarVersion(db, editados, 'Edicion a mano')

    expect(await db.listasPrecios.count()).toBe(2)
    const vigente = await listaVigente(db)
    expect(vigente?.version).toBe(2)
    expect(vigente?.items.placa_blanca.precio).toBe(100000)
    expect(vigente?.items.manija.precio).toBe(6000)
  })

  test('la vigente es siempre la de mayor version despues de varias ediciones', async () => {
    for (let i = 0; i < 5; i++) {
      const v = await listaVigente(db)
      if (!v) throw new Error('sin lista')
      const items = structuredClone(v.items)
      items.placa_blanca.precio = 100000 + i
      await guardarVersion(db, items, `Edicion ${i}`)
    }
    const vigente = await listaVigente(db)
    expect(vigente?.version).toBe(6)
    expect(vigente?.items.placa_blanca.precio).toBe(100004)
    expect(await db.listasPrecios.count()).toBe(6)
  })

  test('la version anterior queda intacta: el historial sirve', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')
    const items = structuredClone(v1.items)
    items.placa_blanca.precio = 999999
    await guardarVersion(db, items, 'Edicion')

    const vieja = await db.listasPrecios.get(v1.id)
    expect(vieja?.items.placa_blanca.precio).toBe(93000)

    const orden = await historial(db)
    expect(orden.map((l) => l.version)).toStrictEqual([2, 1])
    expect(orden[0].nota).toBe('Edicion')
  })

  test('guardarVersion no comparte objetos con lo que le pasaron', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')
    const items = structuredClone(v1.items)
    const fila = await guardarVersion(db, items, 'x')
    items.placa_blanca.precio = 1
    const leida = await db.listasPrecios.get(fila.id)
    expect(leida?.items.placa_blanca.precio).toBe(93000)
  })
})

describe('ajuste general por porcentaje', () => {
  beforeEach(async () => {
    await sembrar(db)
  })

  test('crea una sola version con su nota', async () => {
    await ajustarPorcentaje(db, 15)
    expect(await db.listasPrecios.count()).toBe(2)
    const vigente = await listaVigente(db)
    expect(vigente?.version).toBe(2)
    expect(vigente?.nota).toBe('Ajuste general +15 %')
  })

  test('sube los precios y los deja enteros', async () => {
    const antes = await listaVigente(db)
    await ajustarPorcentaje(db, 15)
    const despues = await listaVigente(db)

    // 93.000 x 1,15 = 106.950
    expect(despues?.items.placa_blanca.precio).toBe(106950)
    // 122.200 x 1,15 = 140.530
    expect(despues?.items.placa_revestida_a.precio).toBe(140530)

    for (const item of Object.values(despues?.items ?? {})) {
      expect(Number.isInteger(item.precio)).toBe(true)
    }
    // Ninguno quedo igual salvo los que estaban en 0.
    for (const [codigo, item] of Object.entries(antes?.items ?? {})) {
      if (item.precio > 0) expect(despues?.items[codigo].precio).toBeGreaterThan(item.precio)
    }
  })

  test('un porcentaje con decimales redondea, no trunca', async () => {
    await ajustarPorcentaje(db, 7.3)
    const v = await listaVigente(db)
    expect(v?.items.placa_blanca.precio).toBe(Math.round(93000 * 1.073))
    expect(v?.items.manija.precio).toBe(Math.round(5000 * 1.073))
    expect(v?.nota).toBe('Ajuste general +7,3 %')
  })

  test('los items en 0 no se tocan, ni su precio ni su actualizadoEn', async () => {
    const antes = await listaVigente(db)
    await ajustarPorcentaje(db, 15, '2026-08-25')
    const despues = await listaVigente(db)

    for (const codigo of ['zocalo', 'tapacantos']) {
      expect(despues?.items[codigo].precio).toBe(0)
      // Lo que importa: siguen viejos, asi que la pantalla 9 los sigue
      // mostrando en rojo. Un aumento general no los vuelve datos frescos.
      expect(despues?.items[codigo].actualizadoEn).toBe(antes?.items[codigo].actualizadoEn)
      expect(despues?.items[codigo].confianza).toBe('pendiente')
    }
    // Y el resto si se actualizo.
    expect(despues?.items.placa_blanca.actualizadoEn).toBe('2026-08-25')
  })

  test('el kit tiene precio, asi que el ajuste si lo sube', async () => {
    await ajustarPorcentaje(db, 10)
    const v = await listaVigente(db)
    expect(v?.items.kit.precio).toBe(110000)
    // Pero sigue sin saberse que incluye.
    expect(v?.items.kit.confianza).toBe('pendiente')
  })
})

describe('precios desactualizados', () => {
  beforeEach(async () => {
    await sembrar(db)
  })

  test('un borrador con la lista vigente no esta desactualizado', async () => {
    const v = await listaVigente(db)
    if (!v) throw new Error('sin lista')
    const p = presupuesto(v.id)
    await db.presupuestos.add(p)
    expect(await precioDesactualizado(db, p)).toBe(false)
  })

  test('un borrador con una lista vieja si lo esta', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')
    const p = presupuesto(v1.id)
    await db.presupuestos.add(p)

    await ajustarPorcentaje(db, 15)

    expect(await precioDesactualizado(db, p)).toBe(true)
    const pendientes = await borradoresDesactualizados(db)
    expect(pendientes.map((x) => x.id)).toStrictEqual([p.id])
  })

  test('un presupuesto emitido conserva su lista aunque haya versiones nuevas', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')
    const emitido = presupuesto(v1.id, 'enviado')
    await db.presupuestos.add(emitido)

    await ajustarPorcentaje(db, 15)
    await ajustarPorcentaje(db, 20)

    const leido = await db.presupuestos.get(emitido.id)
    expect(leido?.listaPreciosId).toBe(v1.id)
    // Congelado no es lo mismo que desactualizado: se quedo con su lista
    // porque asi se decidio.
    expect(await precioDesactualizado(db, leido as Presupuesto)).toBe(false)
    expect(await borradoresDesactualizados(db)).toStrictEqual([])
  })

  test('aceptado y rechazado tambien quedan congelados', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')
    for (const estado of ['aceptado', 'rechazado'] as const) {
      const p = presupuesto(v1.id, estado)
      await db.presupuestos.add(p)
      await ajustarPorcentaje(db, 5)
      expect(await precioDesactualizado(db, p)).toBe(false)
    }
  })
})
