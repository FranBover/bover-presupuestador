// fake-indexeddb/auto instala los globales que Dexie necesita. Con esto alcanza
// para correr en environment: 'node', sin pasar Vitest a jsdom.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { crearBase, nuevoId, type BaseBover } from './db.ts'
import {
  estaCongelado,
  faltaParaEmitir,
  type EstadoPresupuesto,
  type Presupuesto,
} from './tipos.ts'
import {
  ajustarPorcentaje,
  borradoresDesactualizados,
  guardarVersion,
  historial,
  listaVigente,
  precioDesactualizado,
} from './listasPrecios.ts'
import {
  exportarRespaldo,
  exportarRespaldoComoTexto,
  leerRespaldo,
  nombreArchivoRespaldo,
  RespaldoInvalido,
  restaurarDesdeTexto,
  VERSION_FORMATO_RESPALDO,
} from './respaldo.ts'
import { aMuebleDelMotor, aMueblesDelMotor, codigoRevestidaDe } from './conversion.ts'
import type { Acabado, Cliente, MuebleGuardado } from './tipos.ts'
import {
  borrarCliente,
  borrarPresupuesto,
  buscarPresupuestosPorCliente,
  crearCliente,
  crearPresupuesto,
  emitirPresupuesto,
  guardarCliente,
  guardarPresupuesto,
  listaDelPresupuesto,
  listarClientes,
  listarPresupuestos,
  obtenerCliente,
  obtenerPresupuesto,
  abrirPresupuesto,
} from './repositorios.ts'
import { usePresupuestoEnCurso } from '../estado/presupuestoEnCurso.ts'
import { abrirPresupuestoDesdeLaBase } from '../estado/abrirPresupuesto.ts'
import { contiene, normalizar } from './texto.ts'
import { comoListaDelMotor, intentarTotalEfectivo } from './totales.ts'
import { origenAMano } from '../pantallas/precios/textos.ts'
import {
  consumoPlacas,
  cotizarMueble,
  cuerpoVacio,
  piezasDeMueble,
  validarMueble,
} from '../motor/motor.ts'
import { sembrar } from './semillas.ts'
import { LISTA_CUADERNO, pendientes } from '../motor/motor.ts'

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
    expect(hecho).toStrictEqual({ listaPrecios: true, acabados: true, listasLimpiadas: 0 })

    const listas = await db.listasPrecios.toArray()
    expect(listas.length).toBe(1)
    expect(listas[0].version).toBe(1)
    expect(listas[0].vigenteDesde).toBe('2025-06-01')
    // Doce desde M1: el zocalo se retiro del catalogo. No se compra, se corta.
    expect(Object.keys(listas[0].items).length).toBe(12)
    expect(listas[0].items.zocalo).toBeUndefined()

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
    expect(segunda).toStrictEqual({ listaPrecios: false, acabados: false, listasLimpiadas: 0 })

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
    expect(items.length).toBe(12)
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

  test('el conteo de confianza es 2 confirmados, 8 inferidos y 2 pendientes', async () => {
    await sembrar(db)
    const fila = await db.listasPrecios.toCollection().first()
    const items = Object.values(fila?.items ?? {})
    const cuenta = (c: string) => items.filter((i) => i.confianza === c).length
    expect([cuenta('confirmado'), cuenta('inferido'), cuenta('pendiente')]).toStrictEqual([2, 8, 2])
    // Desde M1 el unico item en 0 es el tapacantos, y esta en 0 a proposito: va
    // dentro del 10 % de varios. El zocalo se retiro porque no se compra.
    expect(
      items
        .filter((i) => i.precio === 0)
        .map((i) => i.codigo)
        .sort(),
    ).toStrictEqual(['tapacantos'])
  })

  test('el zocalo ya no esta en el catalogo, ni en una lista vieja', async () => {
    // No se compra: se corta de la misma placa. Un item en 0 esperando un precio
    // que no existe era ruido en rojo permanente en la pantalla 9.
    await sembrar(db)
    const vigente = await listaVigente(db)
    expect(vigente?.items.zocalo).toBeUndefined()

    // Y si ya habia una lista guardada de antes, se limpia al sembrar.
    await db.listasPrecios.put({
      ...vigente!,
      items: {
        ...vigente!.items,
        zocalo: {
          codigo: 'zocalo',
          descripcion: 'Zocalo',
          unidad: 'metro',
          categoria: 'otros',
          precio: 0,
          actualizadoEn: '2025-06-01',
          confianza: 'pendiente',
          origen: 'de antes de M1',
        },
      },
    })
    const hecho = await sembrar(db)
    expect(hecho.listasLimpiadas).toBe(1)
    expect((await listaVigente(db))?.items.zocalo).toBeUndefined()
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
    totalEfectivo: 0,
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

    for (const codigo of ['tapacantos']) {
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

  test('un borrador que quedo con una lista vieja si lo esta', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')

    // La version nueva primero, y recien despues el borrador apuntando a la
    // vieja: es la unica forma de que uno quede atras, porque guardar la
    // version recalcula los que ya estaban.
    await ajustarPorcentaje(db, 15)
    const p = presupuesto(v1.id)
    await db.presupuestos.add(p)

    expect(await precioDesactualizado(db, p)).toBe(true)
    const pendientes = await borradoresDesactualizados(db)
    expect(pendientes.map((x) => x.id)).toStrictEqual([p.id])
  })

  test('guardar una version nueva no deja ningun borrador atras', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')
    await db.presupuestos.add(presupuesto(v1.id))
    await db.presupuestos.add(presupuesto(v1.id))

    await ajustarPorcentaje(db, 15)

    expect(await borradoresDesactualizados(db)).toStrictEqual([])
    const nueva = await listaVigente(db)
    const leidos = await db.presupuestos.toArray()
    expect(leidos.map((p) => p.listaPreciosId)).toStrictEqual([nueva?.id, nueva?.id])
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

describe('respaldo a JSON', () => {
  async function baseConDatos() {
    await sembrar(db)
    const v = await listaVigente(db)
    if (!v) throw new Error('sin lista')
    await db.clientes.add({
      id: nuevoId(),
      nombre: 'Milla Norma',
      telefono: '2942-537041',
      direccion: 'Barrio Antena Puyen 1728',
      tipo: 'particular',
      creadoEn: '2026-08-25',
    })
    await db.presupuestos.add(presupuesto(v.id))
    await ajustarPorcentaje(db, 15)
    return v
  }

  async function retrato() {
    const [clientes, presupuestos, listas, acabados] = await Promise.all([
      db.clientes.toArray(),
      db.presupuestos.toArray(),
      db.listasPrecios.orderBy('version').toArray(),
      db.acabados.orderBy('nombre').toArray(),
    ])
    return JSON.stringify({ clientes, presupuestos, listas, acabados })
  }

  test('exportar y restaurar deja la base igual que antes', async () => {
    await baseConDatos()
    const antes = await retrato()

    const texto = exportarRespaldoComoTexto(await exportarRespaldo(db))

    // Se vacia del todo y se restaura desde el archivo.
    await db.clientes.clear()
    await db.presupuestos.clear()
    await db.listasPrecios.clear()
    await db.acabados.clear()
    expect(await db.listasPrecios.count()).toBe(0)

    await restaurarDesdeTexto(db, texto)

    expect(await retrato()).toBe(antes)
  })

  test('el archivo lleva version de formato y fecha de exportacion', async () => {
    await sembrar(db)
    const r = await exportarRespaldo(db)
    expect(r.formato).toBe(VERSION_FORMATO_RESPALDO)
    expect(r.exportadoEn).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(nombreArchivoRespaldo(r)).toMatch(/^bover-respaldo-\d{4}-\d{2}-\d{2}\.json$/)
  })

  test('restaurar REEMPLAZA y no fusiona', async () => {
    await sembrar(db)
    const vieja = await listaVigente(db)
    if (!vieja) throw new Error('sin lista')
    const clienteViejo = nuevoId()
    await db.clientes.add({
      id: clienteViejo,
      nombre: 'Cliente del respaldo',
      tipo: 'particular',
      creadoEn: '2026-01-01',
    })
    const texto = exportarRespaldoComoTexto(await exportarRespaldo(db))

    // Despues del respaldo la base sigue viviendo: otro cliente y dos ajustes.
    const clienteNuevo = nuevoId()
    await db.clientes.add({
      id: clienteNuevo,
      nombre: 'Cliente posterior',
      tipo: 'empresa',
      creadoEn: '2026-08-25',
    })
    await ajustarPorcentaje(db, 15)
    await ajustarPorcentaje(db, 20)
    expect(await db.clientes.count()).toBe(2)
    expect(await db.listasPrecios.count()).toBe(3)

    await restaurarDesdeTexto(db, texto)

    // Si fusionara, quedarian los dos clientes y las tres listas.
    expect(await db.clientes.count()).toBe(1)
    expect(await db.clientes.get(clienteNuevo)).toBe(undefined)
    expect((await db.clientes.get(clienteViejo))?.nombre).toBe('Cliente del respaldo')
    expect(await db.listasPrecios.count()).toBe(1)
    expect((await listaVigente(db))?.version).toBe(1)
  })

  test('restaurar sobre una base vacia funciona igual', async () => {
    await baseConDatos()
    const texto = exportarRespaldoComoTexto(await exportarRespaldo(db))
    const esperado = await retrato()

    const otra = crearBase(`bover-restaurada-${++n}`)
    await otra.open()
    await restaurarDesdeTexto(otra, texto)

    const [clientes, presupuestos, listas, acabados] = await Promise.all([
      otra.clientes.toArray(),
      otra.presupuestos.toArray(),
      otra.listasPrecios.orderBy('version').toArray(),
      otra.acabados.orderBy('nombre').toArray(),
    ])
    expect(JSON.stringify({ clientes, presupuestos, listas, acabados })).toBe(esperado)
    otra.close()
  })

  test('un archivo que no es JSON no rompe la base', async () => {
    await baseConDatos()
    const antes = await retrato()
    await expect(restaurarDesdeTexto(db, 'esto no es json')).rejects.toBeInstanceOf(
      RespaldoInvalido,
    )
    expect(await retrato()).toBe(antes)
  })

  test('un archivo sin una tabla se rechaza antes de tocar nada', async () => {
    await baseConDatos()
    const antes = await retrato()
    const roto = JSON.stringify({
      formato: 1,
      exportadoEn: '2026-08-25T00:00:00.000Z',
      clientes: [],
    })
    await expect(restaurarDesdeTexto(db, roto)).rejects.toBeInstanceOf(RespaldoInvalido)
    expect(await retrato()).toBe(antes)
  })

  test('un respaldo de un formato mas nuevo se rechaza con un mensaje claro', async () => {
    await sembrar(db)
    const r = await exportarRespaldo(db)
    const delFuturo = JSON.stringify({ ...r, formato: VERSION_FORMATO_RESPALDO + 1 })
    await expect(restaurarDesdeTexto(db, delFuturo)).rejects.toThrow(/mas nuevo/)
  })

  test('el respaldo es texto plano y se puede volver a leer', async () => {
    await baseConDatos()
    const texto = exportarRespaldoComoTexto(await exportarRespaldo(db))
    expect(typeof texto).toBe('string')
    const vuelta = leerRespaldo(texto)
    expect(vuelta.listasPrecios.length).toBe(2)
    expect(vuelta.acabados.length).toBe(4)
    expect(vuelta.clientes.length).toBe(1)
  })
})

// Un mueble guardado minimo, con los acabados que le pasen.
function muebleGuardado(
  acabadoInterior: string,
  acabadoExterior: string,
  extra: Partial<MuebleGuardado> = {},
): MuebleGuardado {
  return {
    id: 'm1',
    nombre: 'Bajo mesada',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad: 56,
    tramos: [
      {
        anchoEspacio: 200,
        cuerpos: [
          { ...cuerpoVacio('a', 'puertas', 120), puertas: 2, estantes: 1 },
          { ...cuerpoVacio('b', 'cajones', 60), cajones: 4 },
        ],
        uniones: ['compartida'],
        extremoIzq: 'visible',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
    acabadoInterior,
    acabadoExterior,
    cierreSuavePuertas: true,
    cierreSuaveCajones: false,
    llevaManijas: true,
    llevaZocalo: false,
    multiplicadorManoObra: 2.5,
    ...extra,
  }
}

describe('conversion de MuebleGuardado al Mueble del motor', () => {
  let catalogo: Acabado[]

  beforeEach(async () => {
    await sembrar(db)
    catalogo = await db.acabados.toArray()
  })

  const buscar = (nombre: string) => {
    const a = catalogo.find((x) => x.nombre === nombre)
    if (!a) throw new Error(`no hay acabado ${nombre}`)
    return a
  }

  test('el exterior blanco da exteriorRevestido false', () => {
    const blanco = buscar('Blanco liso')
    const { mueble } = aMuebleDelMotor(muebleGuardado(blanco.id, blanco.id), catalogo)
    expect(mueble.exteriorRevestido).toBe(false)
  })

  test('el exterior de color da exteriorRevestido true', () => {
    const blanco = buscar('Blanco liso')
    const roble = buscar('Roble dakar')
    const { mueble } = aMuebleDelMotor(muebleGuardado(blanco.id, roble.id), catalogo)
    expect(mueble.exteriorRevestido).toBe(true)
  })

  test('produce el Mueble que el motor espera, y ese mueble cotiza', () => {
    const blanco = buscar('Blanco liso')
    const roble = buscar('Roble dakar')
    const guardado = muebleGuardado(blanco.id, roble.id)
    const { mueble } = aMuebleDelMotor(guardado, catalogo)

    // El motor no protesta.
    expect(validarMueble(mueble)).toStrictEqual([])

    const piezas = piezasDeMueble(mueble)
    expect(piezas.length).toBeGreaterThan(0)
    // Con exterior revestido tiene que haber piezas de los dos materiales.
    expect(new Set(piezas.map((p) => p.material))).toContain('revestida')

    const c = cotizarMueble(mueble, LISTA_CUADERNO)
    expect(c.efectivo).toBeGreaterThan(0)
    expect(c.lineas.length).toBeGreaterThan(0)
  })

  test('el multiplicador del mueble guardado llega a la cotizacion', () => {
    const blanco = buscar('Blanco liso')
    const normal = aMuebleDelMotor(muebleGuardado(blanco.id, blanco.id), catalogo).mueble
    const caro = aMuebleDelMotor(
      muebleGuardado(blanco.id, blanco.id, { multiplicadorManoObra: 3 }),
      catalogo,
    ).mueble
    const a = cotizarMueble(normal, LISTA_CUADERNO)
    const b = cotizarMueble(caro, LISTA_CUADERNO)
    expect(b.totalMateriales).toBe(a.totalMateriales)
    expect(b.efectivo / a.efectivo).toBeCloseTo(3 / 2.5, 10)
  })

  test('no avisa nada cuando el interior es blanco', () => {
    const blanco = buscar('Blanco liso')
    const roble = buscar('Roble dakar')
    const { avisos } = aMuebleDelMotor(muebleGuardado(blanco.id, roble.id), catalogo)
    expect(avisos).toStrictEqual([])
  })

  test('avisa cuando el acabado interior no es blanco, porque no se cobra', () => {
    const nogal = buscar('Nogal')
    const roble = buscar('Roble dakar')
    const { avisos } = aMuebleDelMotor(muebleGuardado(nogal.id, roble.id), catalogo)
    expect(avisos.length).toBe(1)
    expect(avisos[0].codigo).toBe('acabado_interior_no_se_cobra')
    expect(avisos[0].gravedad).toBe('aviso')
    expect(avisos[0].muebleId).toBe('m1')
    expect(avisos[0].mensaje).toContain('Nogal')
  })

  test('el zocalo ya no lleva aviso: desde M1 se cobra', () => {
    // El aviso `zocalo_no_se_cobra` existia para cortar una perdida silenciosa.
    // Ahora el zocalo es una pieza del despiece, asi que el aviso mentiria.
    const blanco = buscar('Blanco liso')
    const roble = buscar('Roble dakar')
    const { avisos } = aMuebleDelMotor(
      muebleGuardado(blanco.id, roble.id, { llevaZocalo: true, alturaZocalo: 10 }),
      catalogo,
    )
    expect(avisos.map((a) => a.codigo)).not.toContain('zocalo_no_se_cobra')
  })

  test('el zocalo cruza el puente: llega al motor con su altura', () => {
    const blanco = buscar('Blanco liso')
    const { mueble } = aMuebleDelMotor(
      muebleGuardado(blanco.id, blanco.id, { llevaZocalo: true, alturaZocalo: 12 }),
      catalogo,
    )
    expect(mueble.llevaZocalo).toBe(true)
    expect(mueble.alturaZocalo).toBe(12)
  })

  test('el zocalo entra al despiece y suma area, y nunca abarata', () => {
    // Este test decia que el zocalo NO movia el total, y estaba puesto para
    // caerse el dia que entrara a la cuenta. Quedo dado vuelta.
    //
    // Lo que NO se puede afirmar es que el total suba siempre: las placas se
    // cobran de a media, asi que una tira de 178 x 10 puede caber en el
    // sobrante de la ultima y no mover un peso. Lo que no puede es bajar.
    const blanco = buscar('Blanco liso')
    const sin = aMuebleDelMotor(muebleGuardado(blanco.id, blanco.id), catalogo).mueble
    const con = aMuebleDelMotor(
      muebleGuardado(blanco.id, blanco.id, { llevaZocalo: true, alturaZocalo: 10 }),
      catalogo,
    ).mueble

    const piezas = piezasDeMueble(con)
    expect(piezas.filter((p) => p.tipo === 'zocalo')).toHaveLength(1)
    expect(piezasDeMueble(sin).filter((p) => p.tipo === 'zocalo')).toHaveLength(0)

    const areaDe = (m: typeof con) =>
      consumoPlacas(piezasDeMueble(m)).reduce((a, c) => a + c.areaCm2, 0)
    expect(areaDe(con)).toBeGreaterThan(areaDe(sin))

    expect(cotizarMueble(con, LISTA_CUADERNO).efectivo).toBeGreaterThanOrEqual(
      cotizarMueble(sin, LISTA_CUADERNO).efectivo,
    )
  })

  test('un acabado exterior desconocido se cobra revestido y sale como error', () => {
    const blanco = buscar('Blanco liso')
    const { mueble, avisos } = aMuebleDelMotor(muebleGuardado(blanco.id, 'no-existe'), catalogo)
    // La opcion cara: mejor pasarse de mas que cotizar por debajo del costo.
    expect(mueble.exteriorRevestido).toBe(true)
    expect(avisos.map((a) => a.codigo)).toContain('acabado_exterior_desconocido')
    expect(avisos[0].gravedad).toBe('error')
  })

  test('un acabado interior desconocido avisa pero no rompe', () => {
    const roble = buscar('Roble dakar')
    const { mueble, avisos } = aMuebleDelMotor(muebleGuardado('no-existe', roble.id), catalogo)
    expect(mueble.exteriorRevestido).toBe(true)
    expect(avisos.map((a) => a.codigo)).toStrictEqual(['acabado_interior_desconocido'])
  })

  test('codigoRevestidaDe lleva la gama del acabado al precio', () => {
    const blanco = buscar('Blanco liso')
    const roble = buscar('Roble dakar')
    expect(codigoRevestidaDe(muebleGuardado(blanco.id, roble.id), catalogo)).toBe(
      'placa_revestida_a',
    )
    // Con exterior blanco no hay placa revestida que elegir.
    expect(codigoRevestidaDe(muebleGuardado(blanco.id, blanco.id), catalogo)).toBe(undefined)
  })

  test('aMueblesDelMotor junta los avisos de todos los muebles', () => {
    const nogal = buscar('Nogal')
    const roble = buscar('Roble dakar')
    const blanco = buscar('Blanco liso')
    const { muebles, avisos } = aMueblesDelMotor(
      [
        muebleGuardado(blanco.id, roble.id, { id: 'm1' }),
        muebleGuardado(nogal.id, roble.id, { id: 'm2' }),
      ],
      catalogo,
    )
    expect(muebles.length).toBe(2)
    expect(avisos.length).toBe(1)
    expect(avisos[0].muebleId).toBe('m2')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El total en vivo de la pantalla 4
//
// La pantalla 4 no espera al guardado para mostrar el total: llama a
// `intentarTotalEfectivo` en memoria con cada tecla, porque el numero tiene que
// moverse mientras el cliente mira y el autoguardado tiene 400 ms de espera.
// Ese camino es distinto del de `guardarPresupuesto` y merece su propia prueba.
// ─────────────────────────────────────────────────────────────────────────────

describe('el total del presupuesto, calculado en memoria', () => {
  let catalogo: Acabado[]
  let cliente: Cliente

  beforeEach(async () => {
    await sembrar(db)
    catalogo = await db.acabados.toArray()
    cliente = await crearCliente(db, { nombre: 'QTH SRL', tipo: 'empresa' })
  })

  const buscar = (nombre: string) => {
    const a = catalogo.find((x) => x.nombre === nombre)
    if (!a) throw new Error(`No hay acabado "${nombre}"`)
    return a
  }

  async function conMuebles(muebles: MuebleGuardado[]) {
    const p = await crearPresupuesto(db, cliente.id)
    const lista = await listaVigente(db)
    if (!lista) throw new Error('sin lista')
    return intentarTotalEfectivo({ ...p, muebles }, comoListaDelMotor(lista), catalogo)
  }

  test('sin muebles el total es cero, y eso no es una falla', async () => {
    const intento = await conMuebles([])
    expect(intento.ok && intento.total).toBe(0)
  })

  test('con varios muebles suma los tres', async () => {
    const blanco = buscar('Blanco liso')
    const uno = muebleGuardado(blanco.id, blanco.id, { id: 'm1' })
    const dos = muebleGuardado(blanco.id, blanco.id, { id: 'm2' })
    const tres = muebleGuardado(blanco.id, blanco.id, { id: 'm3' })

    const solo = await conMuebles([uno])
    const tresJuntos = await conMuebles([uno, dos, tres])

    if (!solo.ok || !tresJuntos.ok) throw new Error('no cotizo')
    expect(tresJuntos.total).toBe(solo.total * 3)
  })

  test('cada mueble lleva su propio multiplicador de mano de obra', async () => {
    const blanco = buscar('Blanco liso')
    const normal = muebleGuardado(blanco.id, blanco.id, { id: 'm1' })
    const caro = muebleGuardado(blanco.id, blanco.id, { id: 'm2', multiplicadorManoObra: 5 })

    const solo = await conMuebles([normal])
    const ambos = await conMuebles([normal, caro])

    if (!solo.ok || !ambos.ok) throw new Error('no cotizo')
    // El segundo con el doble de multiplicador cuesta el doble que el primero.
    expect(ambos.total).toBe(solo.total * 3)
  })

  test('un mueble a medio cargar cotiza igual: no hay falla', async () => {
    // Es el estado en el que se abre la pantalla 4 con una esquina recien
    // creada: un tramo con el esquinero y otro vacio.
    const blanco = buscar('Blanco liso')
    const aMedias = muebleGuardado(blanco.id, blanco.id, {
      tramos: [
        {
          anchoEspacio: 128,
          cuerpos: [cuerpoVacio('e1', 'esquinero', 56)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'visible',
          profundidad: 56,
        },
        {
          anchoEspacio: 28,
          cuerpos: [],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    })

    const intento = await conMuebles([aMedias])
    expect(intento.ok).toBe(true)
    expect(intento.ok && intento.total).toBeGreaterThan(0)
  })

  test('una sección que no sale de la placa devuelve falla, no un precio de menos', async () => {
    // DEUDA-MOTOR 18. Antes esto devolvia un total MAS BAJO que el de un mueble
    // chico, porque las piezas que no entraban se descartaban en silencio.
    const blanco = buscar('Blanco liso')
    const gigante = muebleGuardado(blanco.id, blanco.id, {
      tramos: [
        {
          anchoEspacio: 300,
          cuerpos: [{ ...cuerpoVacio('a', 'puertas', 300), puertas: 2, estantes: 1 }],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    })

    const intento = await conMuebles([gigante])

    expect(intento.ok).toBe(false)
    if (!intento.ok) {
      // El motivo sigue siendo `otro`: no hay ninguna otra pantalla adonde
      // llevarlo, se arregla en el mueble. Lo que importa es que el detalle
      // diga que pieza y que hacer.
      expect(intento.falla.motivo).toBe('otro')
      expect(intento.falla.detalle).toContain('no sale de una placa de 183 × 275 cm')
      expect(intento.falla.detalle).toContain('Partí la sección en dos')
    }
  })

  test('sin precio para el material, devuelve la falla en vez de tirar', async () => {
    // Es lo que la barra de la pantalla 4 muestra apagado, con el aviso de la
    // pantalla 1: el total que se ve ya no corresponde a ningun precio real.
    const blanco = buscar('Blanco liso')
    const p = await crearPresupuesto(db, cliente.id)
    const lista = await listaVigente(db)
    if (!lista) throw new Error('sin lista')

    const sinPlaca = { ...comoListaDelMotor(lista), items: {} }
    const intento = intentarTotalEfectivo(
      { ...p, muebles: [muebleGuardado(blanco.id, blanco.id)] },
      sinPlaca,
      catalogo,
    )

    expect(intento.ok).toBe(false)
    if (!intento.ok) expect(intento.falla.motivo).toBe('falta_precio')
  })
})

describe('CRUD de clientes', () => {
  beforeEach(async () => {
    await sembrar(db)
  })

  test('crear, leer, listar, actualizar y borrar', async () => {
    const c = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    expect(c.id).toBeTruthy()
    expect((await obtenerCliente(db, c.id))?.nombre).toBe('Milla Norma')

    await crearCliente(db, { nombre: 'QTH SRL', tipo: 'empresa', cuit: '30-11111111-1' })
    // Ordenados por nombre.
    expect((await listarClientes(db)).map((x) => x.nombre)).toStrictEqual([
      'Milla Norma',
      'QTH SRL',
    ])

    await guardarCliente(db, { ...c, telefono: '2942-537041' })
    expect((await obtenerCliente(db, c.id))?.telefono).toBe('2942-537041')

    await borrarCliente(db, c.id)
    expect(await obtenerCliente(db, c.id)).toBe(undefined)
  })

  test('no se puede borrar un cliente que tiene presupuestos', async () => {
    const c = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    await crearPresupuesto(db, c.id)
    await expect(borrarCliente(db, c.id)).rejects.toThrow(/1 presupuesto/)
    expect(await obtenerCliente(db, c.id)).toBeTruthy()
  })
})

describe('CRUD de presupuestos y totalEfectivo', () => {
  let catalogo: Acabado[]
  let cliente: Cliente

  beforeEach(async () => {
    await sembrar(db)
    catalogo = await db.acabados.toArray()
    cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
  })

  const buscar = (nombre: string) => {
    const a = catalogo.find((x) => x.nombre === nombre)
    if (!a) throw new Error(`no hay acabado ${nombre}`)
    return a
  }

  test('un presupuesto nuevo arranca en borrador, con la lista vigente y total 0', async () => {
    const v = await listaVigente(db)
    const p = await crearPresupuesto(db, cliente.id)
    expect(p.estado).toBe('borrador')
    expect(p.listaPreciosId).toBe(v?.id)
    expect(p.totalEfectivo).toBe(0)
    expect(p.muebles).toStrictEqual([])
  })

  test('totalEfectivo se recalcula al guardar y coincide con cotizarMueble', async () => {
    const blanco = buscar('Blanco liso')
    const roble = buscar('Roble dakar')
    const p = await crearPresupuesto(db, cliente.id)
    const conMueble = { ...p, muebles: [muebleGuardado(blanco.id, roble.id)] }

    const { presupuesto: guardado } = await guardarPresupuesto(db, conMueble)

    const { mueble } = aMuebleDelMotor(conMueble.muebles[0], catalogo)
    const esperado = Math.round(
      cotizarMueble(mueble, LISTA_CUADERNO, { codigoRevestida: 'placa_revestida_a' }).efectivo,
    )
    expect(guardado.totalEfectivo).toBe(esperado)
    expect(guardado.totalEfectivo).toBeGreaterThan(0)

    // Y quedo escrito, no solo devuelto.
    expect((await obtenerPresupuesto(db, p.id))?.totalEfectivo).toBe(esperado)
  })

  test('con dos muebles suma los dos, cada uno con su multiplicador', async () => {
    const blanco = buscar('Blanco liso')
    const roble = buscar('Roble dakar')
    const p = await crearPresupuesto(db, cliente.id)
    const uno = muebleGuardado(blanco.id, roble.id, { id: 'm1' })
    const dos = muebleGuardado(blanco.id, roble.id, { id: 'm2', multiplicadorManoObra: 3 })

    const { presupuesto: soloUno } = await guardarPresupuesto(db, { ...p, muebles: [uno] })
    const { presupuesto: ambos } = await guardarPresupuesto(db, { ...p, muebles: [uno, dos] })

    const efectivoDe = (g: MuebleGuardado) =>
      cotizarMueble(aMuebleDelMotor(g, catalogo).mueble, LISTA_CUADERNO, {
        codigoRevestida: 'placa_revestida_a',
      }).efectivo

    expect(ambos.totalEfectivo).toBe(Math.round(efectivoDe(uno) + efectivoDe(dos)))
    expect(ambos.totalEfectivo).toBeGreaterThan(soloUno.totalEfectivo)
  })

  test('guardar devuelve los avisos de conversion', async () => {
    const nogal = buscar('Nogal')
    const roble = buscar('Roble dakar')
    const p = await crearPresupuesto(db, cliente.id)
    const { avisos } = await guardarPresupuesto(db, {
      ...p,
      muebles: [muebleGuardado(nogal.id, roble.id)],
    })
    expect(avisos.map((a) => a.codigo)).toStrictEqual(['acabado_interior_no_se_cobra'])
  })

  test('borrar un presupuesto lo saca de la base', async () => {
    const p = await crearPresupuesto(db, cliente.id)
    await borrarPresupuesto(db, p.id)
    expect(await obtenerPresupuesto(db, p.id)).toBe(undefined)
  })
})

describe('emitirPresupuesto', () => {
  let catalogo: Acabado[]
  let cliente: Cliente

  beforeEach(async () => {
    await sembrar(db)
    catalogo = await db.acabados.toArray()
    cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
  })

  const buscar = (nombre: string) => {
    const a = catalogo.find((x) => x.nombre === nombre)
    if (!a) throw new Error(`no hay acabado ${nombre}`)
    return a
  }

  test('pasa de borrador a enviado y congela un snapshot', async () => {
    const blanco = buscar('Blanco liso')
    const p = await crearPresupuesto(db, cliente.id, { muebles: [muebleGuardado(blanco.id, blanco.id)] })
    const lista = await listaDelPresupuesto(db, p)
    if (!lista) throw new Error('sin lista')

    const { presupuesto: emitido } = await emitirPresupuesto(db, p, lista, catalogo)

    expect(emitido.estado).toBe('enviado')
    expect(emitido.snapshot).toBeDefined()
    expect(emitido.snapshot?.muebles).toHaveLength(1)
    expect(emitido.snapshot?.efectivo).toBe(emitido.totalEfectivo)

    // Y quedo escrito, no solo devuelto.
    const releido = await obtenerPresupuesto(db, p.id)
    expect(releido?.estado).toBe('enviado')
    expect(releido?.snapshot).toBeDefined()
  })

  test('sin cliente ni muebles no se puede emitir', async () => {
    const p = await crearPresupuesto(db, null)
    const lista = await listaDelPresupuesto(db, p)
    if (!lista) throw new Error('sin lista')
    await expect(emitirPresupuesto(db, p, lista, catalogo)).rejects.toThrow()
  })

  test('uno ya congelado no se vuelve a congelar: reusa el mismo snapshot', async () => {
    const blanco = buscar('Blanco liso')
    const p = await crearPresupuesto(db, cliente.id, { muebles: [muebleGuardado(blanco.id, blanco.id)] })
    const lista = await listaDelPresupuesto(db, p)
    if (!lista) throw new Error('sin lista')

    const { presupuesto: primeraVez } = await emitirPresupuesto(db, p, lista, catalogo)
    const { presupuesto: segundaVez } = await emitirPresupuesto(db, primeraVez, lista, catalogo)

    expect(segundaVez.snapshot?.generadoEn).toBe(primeraVez.snapshot?.generadoEn)
  })
})

describe('la pantalla 1: listado y buscador', () => {
  let cliente: Cliente
  let otro: Cliente

  beforeEach(async () => {
    await sembrar(db)
    cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    otro = await crearCliente(db, { nombre: 'QTH SRL', tipo: 'empresa' })
  })

  test('el listado trae nombre de cliente, fecha, total y estado', async () => {
    const p = await crearPresupuesto(db, cliente.id, { fecha: '2026-08-20' })
    await guardarPresupuesto(db, { ...p, totalEfectivo: 0 })

    const resumenes = await listarPresupuestos(db)
    expect(resumenes.length).toBe(1)
    expect(resumenes[0]).toMatchObject({
      id: p.id,
      clienteNombre: 'Milla Norma',
      fecha: '2026-08-20',
      estado: 'borrador',
    })
    expect(typeof resumenes[0].totalEfectivo).toBe('number')
  })

  test('el listado sale del mas nuevo al mas viejo', async () => {
    await crearPresupuesto(db, cliente.id, { fecha: '2026-01-05' })
    await crearPresupuesto(db, cliente.id, { fecha: '2026-08-20' })
    await crearPresupuesto(db, otro.id, { fecha: '2026-05-10' })
    expect((await listarPresupuestos(db)).map((r) => r.fecha)).toStrictEqual([
      '2026-08-20',
      '2026-05-10',
      '2026-01-05',
    ])
  })

  test('el limite recorta los recientes', async () => {
    for (const fecha of ['2026-01-05', '2026-08-20', '2026-05-10']) {
      await crearPresupuesto(db, cliente.id, { fecha })
    }
    expect((await listarPresupuestos(db, 2)).map((r) => r.fecha)).toStrictEqual([
      '2026-08-20',
      '2026-05-10',
    ])
  })

  test('el buscador filtra por nombre de cliente, sin distinguir mayusculas', async () => {
    await crearPresupuesto(db, cliente.id, { fecha: '2026-08-20' })
    await crearPresupuesto(db, otro.id, { fecha: '2026-08-21' })

    const r = await buscarPresupuestosPorCliente(db, 'milla')
    expect(r.map((x) => x.clienteNombre)).toStrictEqual(['Milla Norma'])

    const q = await buscarPresupuestosPorCliente(db, 'QTH')
    expect(q.map((x) => x.clienteNombre)).toStrictEqual(['QTH SRL'])
  })

  test('un buscador vacio devuelve todo, y uno sin resultados devuelve nada', async () => {
    await crearPresupuesto(db, cliente.id)
    await crearPresupuesto(db, otro.id)
    expect((await buscarPresupuestosPorCliente(db, '   ')).length).toBe(2)
    expect(await buscarPresupuestosPorCliente(db, 'zzz')).toStrictEqual([])
  })
})

describe('abrir un presupuesto y la lista de precios', () => {
  let catalogo: Acabado[]
  let cliente: Cliente

  beforeEach(async () => {
    await sembrar(db)
    catalogo = await db.acabados.toArray()
    cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    usePresupuestoEnCurso.getState().cerrarPresupuesto()
  })

  const buscar = (nombre: string) => {
    const a = catalogo.find((x) => x.nombre === nombre)
    if (!a) throw new Error(`no hay acabado ${nombre}`)
    return a
  }

  async function borradorConMueble() {
    const blanco = buscar('Blanco liso')
    const roble = buscar('Roble dakar')
    const p = await crearPresupuesto(db, cliente.id)
    const { presupuesto } = await guardarPresupuesto(db, {
      ...p,
      muebles: [muebleGuardado(blanco.id, roble.id)],
    })
    return presupuesto
  }

  test('un borrador con la lista vigente se abre sin aviso y sin tocarse', async () => {
    const p = await borradorConMueble()
    const abierto = await abrirPresupuesto(db, p.id)
    expect(abierto?.aviso).toBe(undefined)
    expect(abierto?.presupuesto.listaPreciosId).toBe(p.listaPreciosId)
    expect(abierto?.presupuesto.totalEfectivo).toBe(p.totalEfectivo)
  })

  test('el borrador se recalcula al guardar la version, sin que nadie lo abra', async () => {
    const p = await borradorConMueble()
    const totalViejo = p.totalEfectivo
    expect(totalViejo).toBeGreaterThan(0)

    await ajustarPorcentaje(db, 15)
    const nueva = await listaVigente(db)

    // Sin abrirlo: ya esta escrito.
    const recalculado = await obtenerPresupuesto(db, p.id)
    expect(recalculado?.listaPreciosId).toBe(nueva?.id)
    expect(recalculado?.totalEfectivo).toBeGreaterThan(totalViejo)
    // Y con el numero que Fernando vio la ultima vez al lado, que es lo que
    // deja a la fila decir de cuanto a cuanto.
    expect(recalculado?.totalAnterior).toBe(totalViejo)
  })

  test('dos actualizaciones seguidas conservan el total que Fernando vio', async () => {
    const p = await borradorConMueble()
    const totalViejo = p.totalEfectivo

    await ajustarPorcentaje(db, 15)
    await ajustarPorcentaje(db, 10)

    // El intermedio no existio para el: el anterior sigue siendo el primero.
    const recalculado = await obtenerPresupuesto(db, p.id)
    expect(recalculado?.totalAnterior).toBe(totalViejo)
  })

  test('abrirlo trae el aviso con los dos totales y limpia el anterior', async () => {
    const p = await borradorConMueble()
    const totalViejo = p.totalEfectivo
    await ajustarPorcentaje(db, 15)

    const abierto = await abrirPresupuesto(db, p.id)

    expect(abierto?.aviso).toMatchObject({ presupuestoId: p.id, totalAnterior: totalViejo })
    expect(abierto?.aviso?.totalNuevo).toBe(abierto?.presupuesto.totalEfectivo)

    // Se limpio, y no solo en lo devuelto: abrirlo otra vez ya no avisa nada.
    expect(abierto?.presupuesto.totalAnterior).toBe(undefined)
    expect((await obtenerPresupuesto(db, p.id))?.totalAnterior).toBe(undefined)
    expect((await abrirPresupuesto(db, p.id))?.aviso).toBe(undefined)
  })

  test('un borrador que quedo atras se recalcula al abrirlo, como red de seguridad', async () => {
    const p = await borradorConMueble()
    const totalViejo = p.totalEfectivo

    // Se mueve la lista por abajo, sin pasar por guardarVersion: es el
    // presupuesto que el recalculo por lo que sea no agarro.
    await ajustarPorcentaje(db, 15)
    await db.presupuestos.update(p.id, {
      listaPreciosId: p.listaPreciosId,
      totalEfectivo: totalViejo,
      totalAnterior: undefined,
    })

    const abierto = await abrirPresupuesto(db, p.id)
    const nueva = await listaVigente(db)
    expect(abierto?.presupuesto.listaPreciosId).toBe(nueva?.id)
    expect(abierto?.aviso?.totalAnterior).toBe(totalViejo)
    expect(abierto?.aviso?.totalNuevo).toBeGreaterThan(totalViejo)
  })

  test('el recalculo sube el total en la misma proporcion que el ajuste', async () => {
    const p = await borradorConMueble()
    await ajustarPorcentaje(db, 100)
    const abierto = await abrirPresupuesto(db, p.id)
    // Con todos los precios al doble, el total tiene que quedar cerca del doble.
    // No exacto: el redondeo a media placa y el entero de los precios mueven algo.
    const razon = (abierto?.presupuesto.totalEfectivo ?? 0) / p.totalEfectivo
    expect(razon).toBeGreaterThan(1.9)
    expect(razon).toBeLessThan(2.1)
  })

  test('un presupuesto enviado con la lista vieja no se toca', async () => {
    const p = await borradorConMueble()
    const { presupuesto: enviado } = await guardarPresupuesto(db, { ...p, estado: 'enviado' })
    const listaCongelada = enviado.listaPreciosId
    const totalCongelado = enviado.totalEfectivo

    await ajustarPorcentaje(db, 15)
    await ajustarPorcentaje(db, 20)

    const abierto = await abrirPresupuesto(db, enviado.id)
    expect(abierto?.aviso).toBe(undefined)
    expect(abierto?.presupuesto.listaPreciosId).toBe(listaCongelada)
    expect(abierto?.presupuesto.totalEfectivo).toBe(totalCongelado)

    const releido = await obtenerPresupuesto(db, enviado.id)
    expect(releido?.listaPreciosId).toBe(listaCongelada)
    expect(releido?.totalEfectivo).toBe(totalCongelado)
  })

  test('aceptado y rechazado tampoco se recalculan', async () => {
    for (const estado of ['aceptado', 'rechazado'] as const) {
      const p = await borradorConMueble()
      const { presupuesto: congelado } = await guardarPresupuesto(db, { ...p, estado })
      const total = congelado.totalEfectivo
      await ajustarPorcentaje(db, 30)
      const abierto = await abrirPresupuesto(db, congelado.id)
      expect(abierto?.aviso).toBe(undefined)
      expect(abierto?.presupuesto.totalEfectivo).toBe(total)
    }
  })

  test('abrir uno que no existe devuelve undefined', async () => {
    expect(await abrirPresupuesto(db, 'no-existe')).toBe(undefined)
  })

  // ───────────────────────────────────────────────────────────────────────────
  // Cuando el motor no puede cotizarlo
  //
  // Se provoca con un acabado exterior que apunta a un codigo de precio que la
  // lista no tiene: el motor pide ese precio y tira PrecioFaltante. Es lo que
  // pasa hoy con un acabado agregado despues de la lista con la que se cotiza.
  // ───────────────────────────────────────────────────────────────────────────

  async function borradorQueNoSePuedeCalcular() {
    const blanco = buscar('Blanco liso')
    const roto: Acabado = {
      id: nuevoId(),
      nombre: 'Acabado sin precio',
      colorHex: '#3C1808',
      codigoPrecio: 'no_esta_en_la_lista',
      esBlanco: false,
      confianzaPrecio: 'pendiente',
      origen: 'test',
    }
    await db.acabados.add(roto)

    // Se escribe a mano: guardarPresupuesto ya no puede calcularlo, y lo que se
    // quiere es un borrador con un total viejo de cuando si se podia.
    const p = await crearPresupuesto(db, cliente.id)
    const conMueble: Presupuesto = {
      ...p,
      muebles: [muebleGuardado(blanco.id, roto.id)],
      totalEfectivo: 999000,
    }
    await db.presupuestos.put(conMueble)
    return conMueble
  }

  test('guardar una version nueva no lo bloquea, pero deja el motivo escrito', async () => {
    const p = await borradorQueNoSePuedeCalcular()

    // La actualizacion de precios se completa igual: un presupuesto roto no
    // puede dejar a Fernando sin poder actualizar la lista.
    const nueva = await ajustarPorcentaje(db, 15)
    expect(nueva.version).toBe(2)

    const leido = await obtenerPresupuesto(db, p.id)
    expect(leido?.fallaDeCalculo?.motivo).toBe('falta_precio')
    expect(leido?.fallaDeCalculo?.codigoItem).toBe('no_esta_en_la_lista')
    // Y no miente: se queda con el total y la lista con los que se calculo.
    expect(leido?.totalEfectivo).toBe(999000)
    expect(leido?.listaPreciosId).toBe(p.listaPreciosId)
    expect(leido?.totalAnterior).toBe(undefined)
  })

  test('la falla se limpia sola cuando el calculo vuelve a funcionar', async () => {
    const p = await borradorQueNoSePuedeCalcular()
    await ajustarPorcentaje(db, 15)
    expect((await obtenerPresupuesto(db, p.id))?.fallaDeCalculo?.motivo).toBe('falta_precio')

    // Aparece el precio que faltaba y se guarda otra version.
    const vigente = await listaVigente(db)
    if (!vigente) throw new Error('sin lista')
    await guardarVersion(
      db,
      {
        ...vigente.items,
        no_esta_en_la_lista: {
          codigo: 'no_esta_en_la_lista',
          descripcion: 'Placa que faltaba',
          unidad: 'placa',
          categoria: 'placas',
          precio: 200000,
          actualizadoEn: '2026-08-26',
          confianza: 'confirmado',
          origen: 'test',
        },
      },
      'Con el precio que faltaba',
    )

    const leido = await obtenerPresupuesto(db, p.id)
    expect(leido?.fallaDeCalculo).toBe(undefined)
    expect(leido?.totalEfectivo).toBeGreaterThan(0)
    expect(leido?.totalEfectivo).not.toBe(999000)
    expect(leido?.listaPreciosId).toBe((await listaVigente(db))?.id)
  })

  test('guardar el borrador guarda lo que escribio, con el motivo al lado', async () => {
    const p = await borradorQueNoSePuedeCalcular()

    // El guardado es automatico y en cada cambio: perder el mueble a medio
    // cargar seria peor que no saber el total.
    const { presupuesto: guardado } = await guardarPresupuesto(db, { ...p, diasEntrega: 40 })
    expect(guardado.diasEntrega).toBe(40)
    expect(guardado.fallaDeCalculo?.motivo).toBe('falta_precio')
    expect(guardado.totalEfectivo).toBe(999000)
  })

  test('no se puede emitir uno que no se puede calcular', async () => {
    const p = await borradorQueNoSePuedeCalcular()
    await expect(guardarPresupuesto(db, { ...p, estado: 'enviado' })).rejects.toThrow(
      /No se puede emitir sin poder calcularlo/,
    )
    expect((await obtenerPresupuesto(db, p.id))?.estado).toBe('borrador')
  })

  test('abrirlo no explota y no inventa un aviso de recalculo', async () => {
    const p = await borradorQueNoSePuedeCalcular()
    await ajustarPorcentaje(db, 15)

    const abierto = await abrirPresupuesto(db, p.id)
    expect(abierto?.aviso).toBe(undefined)
    expect(abierto?.presupuesto.fallaDeCalculo?.motivo).toBe('falta_precio')
    expect(abierto?.presupuesto.totalEfectivo).toBe(999000)
  })

  test('la fila de la pantalla 1 se entera', async () => {
    const p = await borradorQueNoSePuedeCalcular()
    await ajustarPorcentaje(db, 15)

    const fila = (await listarPresupuestos(db)).find((x) => x.id === p.id)
    expect(fila?.fallaDeCalculo?.motivo).toBe('falta_precio')
  })

  test('el store expone el aviso de recalculo y se puede descartar', async () => {
    const p = await borradorConMueble()
    await ajustarPorcentaje(db, 15)

    await abrirPresupuestoDesdeLaBase(db, p.id)

    const estado = usePresupuestoEnCurso.getState()
    expect(estado.presupuestoId).toBe(p.id)
    expect(estado.avisoRecalculo?.presupuestoId).toBe(p.id)
    expect(estado.avisoRecalculo?.totalNuevo).toBeGreaterThan(
      estado.avisoRecalculo?.totalAnterior ?? 0,
    )

    usePresupuestoEnCurso.getState().descartarAvisoRecalculo()
    expect(usePresupuestoEnCurso.getState().avisoRecalculo).toBe(null)
  })

  test('el store expone los avisos de conversion del presupuesto abierto', async () => {
    const nogal = buscar('Nogal')
    const roble = buscar('Roble dakar')
    const p = await crearPresupuesto(db, cliente.id)
    await guardarPresupuesto(db, { ...p, muebles: [muebleGuardado(nogal.id, roble.id)] })

    await abrirPresupuestoDesdeLaBase(db, p.id)

    const estado = usePresupuestoEnCurso.getState()
    expect(estado.avisosConversion.map((a) => a.codigo)).toStrictEqual([
      'acabado_interior_no_se_cobra',
    ])
  })

  test('abrir otro presupuesto limpia el aviso del anterior', async () => {
    const p = await borradorConMueble()
    await ajustarPorcentaje(db, 15)
    await abrirPresupuestoDesdeLaBase(db, p.id)
    expect(usePresupuestoEnCurso.getState().avisoRecalculo).not.toBe(null)

    const otro = await borradorConMueble()
    await abrirPresupuestoDesdeLaBase(db, otro.id)
    expect(usePresupuestoEnCurso.getState().avisoRecalculo).toBe(null)
    expect(usePresupuestoEnCurso.getState().presupuestoId).toBe(otro.id)
  })
})

describe('categoria de los items de precio', () => {
  test('los doce items estan categorizados, y cada uno donde va', async () => {
    await sembrar(db)
    const fila = await listaVigente(db)
    const items = fila?.items ?? {}

    const esperado: Record<string, string> = {
      placa_blanca: 'placas',
      placa_revestida_a: 'placas',
      placa_revestida_b: 'placas',
      fondo: 'placas',
      bisagra_simple: 'herrajes',
      bisagra_suave: 'herrajes',
      corredera_simple: 'herrajes',
      corredera_suave: 'herrajes',
      manija: 'herrajes',
      perfil_aluminio: 'herrajes',
      tapacantos: 'otros',
      kit: 'otros',
    }

    expect(Object.keys(items).sort()).toStrictEqual(Object.keys(esperado).sort())
    for (const [codigo, categoria] of Object.entries(esperado)) {
      expect(items[codigo].categoria).toBe(categoria)
    }
  })

  test('el reparto por categoria es 4 placas, 6 herrajes y 2 otros', async () => {
    await sembrar(db)
    const fila = await listaVigente(db)
    const items = Object.values(fila?.items ?? {})
    const cuenta = (c: string) => items.filter((i) => i.categoria === c).length
    expect([cuenta('placas'), cuenta('herrajes'), cuenta('otros')]).toStrictEqual([4, 6, 2])
  })

  test('el ajuste general conserva la categoria', async () => {
    await sembrar(db)
    await ajustarPorcentaje(db, 15)
    const fila = await listaVigente(db)
    expect(fila?.items.placa_blanca.categoria).toBe('placas')
    expect(fila?.items.kit.categoria).toBe('otros')
  })
})

describe('buscador por nombre de cliente', () => {
  beforeEach(async () => {
    await sembrar(db)
  })

  async function conClientes() {
    const milla = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    const jose = await crearCliente(db, { nombre: 'José Peña', tipo: 'particular' })
    const qth = await crearCliente(db, { nombre: 'QTH SRL', tipo: 'empresa' })
    for (const c of [milla, jose, qth]) await crearPresupuesto(db, c.id)
    return { milla, jose, qth }
  }

  test('encuentra por el medio del nombre, no solo por el principio', async () => {
    await conClientes()
    const r = await buscarPresupuestosPorCliente(db, 'norma')
    expect(r.map((x) => x.clienteNombre)).toStrictEqual(['Milla Norma'])
  })

  test('no distingue mayusculas', async () => {
    await conClientes()
    for (const texto of ['MILLA', 'milla', 'MiLlA']) {
      const r = await buscarPresupuestosPorCliente(db, texto)
      expect(r.map((x) => x.clienteNombre)).toStrictEqual(['Milla Norma'])
    }
  })

  test('no distingue tildes, en los dos sentidos', async () => {
    await conClientes()
    // Se escribe sin tilde y el nombre la tiene.
    expect((await buscarPresupuestosPorCliente(db, 'jose')).length).toBe(1)
    // Se escribe con tilde.
    expect((await buscarPresupuestosPorCliente(db, 'José')).length).toBe(1)
    // La ñ tambien: "Peña" se encuentra escribiendo "pena".
    expect((await buscarPresupuestosPorCliente(db, 'pena')).length).toBe(1)
    expect((await buscarPresupuestosPorCliente(db, 'PEÑA')).length).toBe(1)
  })

  test('normalizar y contiene, sueltos', () => {
    expect(normalizar('  MILLÁ Norma ')).toBe('milla norma')
    expect(normalizar('José Peña')).toBe('jose pena')
    expect(contiene('Milla Norma', 'norma')).toBe(true)
    expect(contiene('Milla Norma', 'NORMA')).toBe(true)
    expect(contiene('José Peña', 'pena')).toBe(true)
    expect(contiene('Milla Norma', 'zzz')).toBe(false)
  })
})

describe('la confianza de un precio', () => {
  beforeEach(async () => {
    await sembrar(db)
  })

  test('el ajuste general NO toca la confianza: subir un inferido lo deja inferido', async () => {
    const antes = await listaVigente(db)
    await ajustarPorcentaje(db, 15)
    const despues = await listaVigente(db)

    for (const [codigo, item] of Object.entries(antes?.items ?? {})) {
      expect(despues?.items[codigo].confianza).toBe(item.confianza)
    }
    // Los que importan, uno por uno.
    expect(despues?.items.placa_blanca.confianza).toBe('inferido')
    expect(despues?.items.manija.confianza).toBe('confirmado')
    expect(despues?.items.tapacantos.confianza).toBe('pendiente')
  })

  test('el ajuste tampoco toca el origen', async () => {
    const antes = await listaVigente(db)
    await ajustarPorcentaje(db, 15)
    const despues = await listaVigente(db)
    expect(despues?.items.placa_blanca.origen).toBe(antes?.items.placa_blanca.origen)
  })

  test('un precio escrito a mano se guarda como confirmado, con su origen nuevo', async () => {
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')

    // Lo que hace la pantalla al editar: precio, fecha, confianza y origen.
    const editados = structuredClone(v1.items)
    editados.tapacantos = {
      ...editados.tapacantos,
      precio: 8000,
      actualizadoEn: '2026-08-26',
      confianza: 'confirmado',
      origen: origenAMano('2026-08-26'),
    }
    await guardarVersion(db, editados, 'Edicion a mano · 1 precio')

    const vigente = await listaVigente(db)
    expect(vigente?.items.tapacantos).toMatchObject({
      precio: 8000,
      confianza: 'confirmado',
      origen: 'Cargado a mano el 2026-08-26',
    })
    // Y deja de contar como pendiente y como sin cargar. Doce items desde M1,
    // menos los dos confirmados de siempre, menos este que se acaba de cargar.
    expect(pendientes({ id: 'x', vigenteDesde: 'x', items: vigente?.items ?? {} }).length).toBe(9)
  })
})

describe('un presupuesto puede no tener cliente todavia', () => {
  beforeEach(async () => {
    await sembrar(db)
  })

  test('se crea sin cliente y queda en borrador', async () => {
    const p = await crearPresupuesto(db)
    expect(p.clienteId).toBe(null)
    expect(p.estado).toBe('borrador')
    expect((await obtenerPresupuesto(db, p.id))?.clienteId).toBe(null)
  })

  test('se puede guardar sin cliente mientras sea borrador', async () => {
    const p = await crearPresupuesto(db)
    const { presupuesto } = await guardarPresupuesto(db, { ...p, diasEntrega: 40 })
    expect(presupuesto.clienteId).toBe(null)
    expect(presupuesto.diasEntrega).toBe(40)
  })

  test('no se puede dejar de ser borrador sin cliente', async () => {
    const p = await crearPresupuesto(db)
    for (const estado of ['enviado', 'aceptado', 'rechazado'] as const) {
      await expect(guardarPresupuesto(db, { ...p, estado })).rejects.toThrow(/sin el cliente/)
    }
    // Y no quedo escrito a medias.
    expect((await obtenerPresupuesto(db, p.id))?.estado).toBe('borrador')
  })

  test('tampoco se puede emitir sin muebles', async () => {
    const cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    const p = await crearPresupuesto(db, cliente.id)
    await expect(guardarPresupuesto(db, { ...p, estado: 'enviado' })).rejects.toThrow(
      /sin los muebles/,
    )
  })

  test('con cliente y con muebles si se puede emitir', async () => {
    const cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    const p = await crearPresupuesto(db, cliente.id)
    const { presupuesto } = await guardarPresupuesto(db, {
      ...(await conMueble(p)),
      estado: 'enviado',
    })
    expect(presupuesto.estado).toBe('enviado')
  })

  test('faltaParaEmitir dice que falta, en el orden del flujo, y nada cuando no falta', async () => {
    const p = await crearPresupuesto(db)
    // Primero el cliente y despues los muebles: ese orden es el que decide
    // adonde lleva tocar la fila de la pantalla 1.
    expect(faltaParaEmitir(p).map((f) => f.requisito)).toStrictEqual(['cliente', 'muebles'])
    expect(faltaParaEmitir(p).map((f) => f.texto)).toStrictEqual(['el cliente', 'los muebles'])

    const conCliente = { ...p, clienteId: 'c1' }
    expect(faltaParaEmitir(conCliente).map((f) => f.requisito)).toStrictEqual(['muebles'])
    expect(faltaParaEmitir(await conMueble(conCliente))).toStrictEqual([])
  })

  /** El mismo presupuesto, con un mueble adentro. */
  async function conMueble(p: Presupuesto): Promise<Presupuesto> {
    const acabados = await db.acabados.toArray()
    const blanco = acabados.find((a) => a.esBlanco) ?? acabados[0]
    return { ...p, muebles: [muebleGuardado(blanco.id, blanco.id)] }
  }

  test('en la lista se muestra, no se esconde, y el nombre viene en null', async () => {
    const cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    await crearPresupuesto(db, cliente.id, { fecha: '2026-08-20' })
    await crearPresupuesto(db, null, { fecha: '2026-08-21' })

    const lista = await listarPresupuestos(db)
    expect(lista.length).toBe(2)
    // El sin cliente es el mas nuevo, asi que va primero.
    expect(lista[0].clienteNombre).toBe(null)
    expect(lista[0].clienteId).toBe(null)
    expect(lista[1].clienteNombre).toBe('Milla Norma')
  })

  test('el buscador por nombre no puede encontrarlos: no tienen con que matchear', async () => {
    const cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
    await crearPresupuesto(db, cliente.id)
    await crearPresupuesto(db, null)

    // Sin texto salen los dos.
    expect((await buscarPresupuestosPorCliente(db, '')).length).toBe(2)
    // Con texto, solo el que tiene nombre.
    const r = await buscarPresupuestosPorCliente(db, 'milla')
    expect(r.length).toBe(1)
    expect(r[0].clienteNombre).toBe('Milla Norma')
  })
})
