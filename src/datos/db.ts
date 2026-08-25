import Dexie, { type EntityTable } from 'dexie'
import type { Acabado, Cliente, ListaPreciosGuardada, Presupuesto } from './tipos.ts'

// IndexedDB via Dexie. Todo local: ESPECIFICACION 7.2 decide datos locales
// primero, porque la app tiene que funcionar sin senal y el volumen entra en el
// telefono.

export type BaseBover = Dexie & {
  clientes: EntityTable<Cliente, 'id'>
  presupuestos: EntityTable<Presupuesto, 'id'>
  listasPrecios: EntityTable<ListaPreciosGuardada, 'id'>
  acabados: EntityTable<Acabado, 'id'>
}

// ─────────────────────────────────────────────────────────────────────────────
// VERSIONADO DEL ESQUEMA. Leer antes de tocar nada de aca abajo.
//
// El bloque version(1) esta congelado. Cualquier cambio futuro va como un
// version(2).stores({...}) NUEVO, debajo, dejando el version(1) tal cual esta.
// Dexie aplica las versiones en orden sobre la base que el usuario ya tiene.
//
// Editar el version(1) despues de que Fernando tenga datos hace que su base
// quede en un esquema que Dexie no sabe migrar: la app deja de abrir y la
// unica salida es borrarla y perder todos los presupuestos. Es el error
// clasico de IndexedDB y no tiene vuelta atras.
//
// Lo que va en stores() son los INDICES, no la forma de los objetos. Dexie
// guarda el objeto entero igual. Asi que agregar un campo opcional que no se
// indexa no necesita version nueva; agregar un indice si.
//
// Primer campo = clave primaria. & = indice unico.
// ─────────────────────────────────────────────────────────────────────────────

export function crearBase(nombre = 'bover'): BaseBover {
  const db = new Dexie(nombre) as BaseBover

  db.version(1).stores({
    clientes: 'id, nombre, tipo, creadoEn',
    presupuestos: 'id, clienteId, fecha, estado, listaPreciosId',
    // version es unico: dos filas con el mismo numero romperian "la vigente es
    // la de mayor version".
    listasPrecios: 'id, &version, vigenteDesde',
    acabados: 'id, nombre, codigoPrecio',
  })

  return db
}

export const db = crearBase()

/** Identificadores. En el iPhone 16 con iOS 26 de Fernando esta de sobra. */
export function nuevoId(): string {
  return crypto.randomUUID()
}
