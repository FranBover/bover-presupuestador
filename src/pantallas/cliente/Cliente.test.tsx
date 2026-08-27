// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../../datos/db.ts'
import { crearCliente, crearPresupuesto, obtenerPresupuesto } from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import { patrones } from '../../rutas/rutas'
import { limpiarBase, montarRuta } from '../../pruebas/montar.tsx'
import { Inicio } from '../inicio/Inicio.tsx'
import { cargarInicio } from '../inicio/cargador.ts'
import { Cliente } from './Cliente.tsx'
import { cargarCliente } from './cargador.ts'

/**
 * Lo que estos tests cubren y los puros no: que la pantalla vacie de verdad el
 * hueco del `clienteId`, y que el autoguardado —escrito y testeado desde la
 * 2.2, y nunca cableado hasta esta pantalla— escriba en la base sin que nadie
 * toque un boton de guardar.
 *
 * La pantalla 1 entra en la lista de rutas a proposito: el ultimo test es el
 * que quedo pendiente de la 3.1, que no se pudo verificar porque ningun
 * presupuesto sobrevivia sin cliente.
 */
const rutas = [
  { path: patrones.inicio, element: <Inicio />, loader: cargarInicio },
  { path: patrones.cliente, element: <Cliente />, loader: cargarCliente },
  // Destino de Continuar. Vacio a proposito: es la tarea 3.3.
  { path: patrones.muebleNuevo, element: <p>pantalla de mueble</p> },
]

/**
 * Monta la pantalla y espera a que el formulario este puesto.
 *
 * `montarRuta` vuelve en cuanto el loader termino, que es un tick antes de que
 * React haya pintado nada. Esperar al primer campo es esperar a la pantalla, y
 * no a un numero de milisegundos.
 */
async function montar(idPresupuesto: string) {
  const montado = await montarRuta(rutas, `/presupuesto/${idPresupuesto}/cliente`)
  await screen.findByLabelText('Nombre')
  return montado
}

const filasDeInicio = () =>
  within(screen.getByRole('list', { name: 'Presupuestos' })).getAllByRole('listitem')

beforeEach(async () => {
  await limpiarBase()
  await sembrar(db)
})

describe('los campos de empresa', () => {
  test('no estan hasta que se elige empresa', async () => {
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    expect(screen.queryByLabelText('Razón social')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('CUIT')).not.toBeInTheDocument()

    await usuario.click(screen.getByRole('radio', { name: 'Empresa' }))

    expect(screen.getByLabelText('Razón social')).toBeInTheDocument()
    expect(screen.getByLabelText('CUIT')).toBeInTheDocument()

    // Y se van de nuevo, sin dejar rastro en pantalla.
    await usuario.click(screen.getByRole('radio', { name: 'Particular' }))
    expect(screen.queryByLabelText('CUIT')).not.toBeInTheDocument()
  })

  test('el CUIT se muestra formateado y avisa sin bloquear cuando falta un digito', async () => {
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('radio', { name: 'Empresa' }))
    await usuario.type(screen.getByLabelText('CUIT'), '3071234567')

    expect(screen.getByText('El CUIT tiene 10 dígitos y tiene que tener 11.')).toBeInTheDocument()
    // Avisa y no bloquea: el boton sigue estando y sigue andando.
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()

    await usuario.type(screen.getByLabelText('CUIT'), '8')
    expect(screen.getByLabelText('CUIT')).toHaveValue('30-71234567-8')
    expect(screen.queryByText(/El CUIT tiene/)).not.toBeInTheDocument()
  })
})

describe('el telefono', () => {
  test('se formatea como los del cuaderno y avisa sin bloquear cuando falta un digito', async () => {
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Teléfono'), '294247796')
    expect(
      screen.getByText(
        'El teléfono tiene 9 dígitos. Los de acá tienen 10, u 11 con el 9 del celular adelante.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()

    await usuario.type(screen.getByLabelText('Teléfono'), '0')
    expect(screen.getByLabelText('Teléfono')).toHaveValue('2942-477960')
    expect(screen.queryByText(/El teléfono tiene/)).not.toBeInTheDocument()
  })

  test('el numero queda guardado en digitos, no con el guion', async () => {
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'Daniela Jerez')
    await usuario.type(screen.getByLabelText('Teléfono'), '2942477960')
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(async () => {
      expect((await db.clientes.toArray())[0]?.telefono).toBe('2942477960')
    })
  })
})

describe('el autocompletado', () => {
  test('un nombre parcial sugiere los clientes cargados, sin tildes y sin mayusculas', async () => {
    await crearCliente(db, { nombre: 'José Peña', tipo: 'particular' })
    await crearCliente(db, { nombre: 'Norma Milla', tipo: 'particular' })
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'PENA')

    const sugeridos = within(screen.getByRole('list', { name: 'Clientes ya cargados' }))
    expect(sugeridos.getByRole('button', { name: 'José Peña' })).toBeInTheDocument()
    expect(sugeridos.queryByRole('button', { name: 'Norma Milla' })).not.toBeInTheDocument()
  })

  test('elegir uno llena los campos y vincula ese cliente al presupuesto', async () => {
    const jose = await crearCliente(db, {
      nombre: 'José Peña',
      telefono: '2942477960',
      direccion: 'Rivadavia 100',
      tipo: 'particular',
    })
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'pena')
    await usuario.click(screen.getByRole('button', { name: 'José Peña' }))

    expect(screen.getByLabelText('Nombre')).toHaveValue('José Peña')
    // Guardado en digitos, mostrado con el guion del cuaderno.
    expect(screen.getByLabelText('Teléfono')).toHaveValue('2942-477960')
    expect(screen.getByLabelText('Dirección')).toHaveValue('Rivadavia 100')

    await waitFor(async () => {
      expect((await obtenerPresupuesto(db, p.id))?.clienteId).toBe(jose.id)
    })
    // Y no creo ningun cliente nuevo.
    expect(await db.clientes.count()).toBe(1)
  })

  test('el cliente que el autoguardado creo a medio escribir no queda en la agenda', async () => {
    // Encontrado mirandolo en el navegador. Fernando tipea "jere", se para a
    // mirar la lista, y en esa pausa el autoguardado ya dio de alta un cliente
    // llamado "jere". Despues toca "Daniela Jerez" y el presupuesto queda bien,
    // pero "jere" quedaba en la agenda y aparecia en las sugerencias siguientes.
    const daniela = await crearCliente(db, { nombre: 'Daniela Jerez', tipo: 'particular' })
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'jere')
    // La pausa de mirar la lista: el debounce llega antes que el dedo.
    await waitFor(async () => {
      expect(await db.clientes.count()).toBe(2)
    })

    await usuario.click(screen.getByRole('button', { name: 'Daniela Jerez' }))

    await waitFor(async () => {
      expect((await db.clientes.toArray()).map((c) => c.nombre)).toStrictEqual(['Daniela Jerez'])
    })
    expect((await obtenerPresupuesto(db, p.id))?.clienteId).toBe(daniela.id)
  })

  test('elegir sin haber escrito nada de mas no borra ningun cliente', async () => {
    const jose = await crearCliente(db, { nombre: 'José Peña', tipo: 'particular' })
    const otro = await crearCliente(db, { nombre: 'Pedro Peñaloza', tipo: 'particular' })
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'pena')
    await usuario.click(screen.getByRole('button', { name: 'José Peña' }))

    await waitFor(async () => {
      expect((await obtenerPresupuesto(db, p.id))?.clienteId).toBe(jose.id)
    })
    // El que no eligio sigue estando: solo se tira el que creo esta pantalla.
    expect(await db.clientes.get(otro.id)).toBeDefined()
  })

  test('editar un campo despues de elegir modifica ese cliente, no crea otro', async () => {
    const jose = await crearCliente(db, {
      nombre: 'José Peña',
      telefono: '2942477960',
      tipo: 'particular',
    })
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'pena')
    await usuario.click(screen.getByRole('button', { name: 'José Peña' }))

    await usuario.clear(screen.getByLabelText('Teléfono'))
    await usuario.type(screen.getByLabelText('Teléfono'), '2942537041')
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))

    await waitFor(async () => {
      expect((await db.clientes.get(jose.id))?.telefono).toBe('2942537041')
    })
    expect(await db.clientes.count()).toBe(1)
  })
})

describe('el autoguardado', () => {
  test('escribir el nombre lo guarda solo, sin tocar ningun boton', async () => {
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'Daniela Jerez')

    // Nadie toco Continuar: lo escribe el debounce de 400 ms.
    await waitFor(
      async () => {
        expect((await obtenerPresupuesto(db, p.id))?.clienteId).not.toBeNull()
      },
      { timeout: 2000 },
    )
    expect((await db.clientes.toArray())[0].nombre).toBe('Daniela Jerez')
  })

  test('irse a segundo plano vuelca lo pendiente sin esperar el debounce', async () => {
    // El escenario para el que se diseño el volcado del ciclo de vida: entra una
    // llamada mientras escribe y iOS suspende la app. Esto prueba el cableado,
    // no el iOS: eso va en la lista del telefono.
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'Media')

    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))

    // Menos de los 400 ms del debounce a proposito: si esto pasa por el
    // temporizador y no por el volcado, no llega a tiempo.
    await waitFor(
      async () => {
        expect((await db.clientes.toArray()).map((c) => c.nombre)).toStrictEqual(['Media'])
      },
      { timeout: 300, interval: 10 },
    )
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })
})

describe('continuar', () => {
  test('sin nombre navega igual y deja el presupuesto sin cliente', async () => {
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    // Escribe el telefono pero no el nombre: no alcanza para que haya cliente.
    await usuario.type(screen.getByLabelText('Teléfono'), '2942477960')
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(await screen.findByText('pantalla de mueble')).toBeInTheDocument()
    expect((await obtenerPresupuesto(db, p.id))?.clienteId).toBeNull()
    expect(await db.clientes.count()).toBe(0)
  })

  test('con nombre crea el cliente, lo vincula y navega', async () => {
    const p = await crearPresupuesto(db)
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'Daniela Jerez')
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(await screen.findByText('pantalla de mueble')).toBeInTheDocument()

    const clientes = await db.clientes.toArray()
    expect(clientes.map((c) => c.nombre)).toStrictEqual(['Daniela Jerez'])
    expect((await obtenerPresupuesto(db, p.id))?.clienteId).toBe(clientes[0].id)
  })

  test('el presupuesto con cliente ya no se descarta al volver a inicio', async () => {
    // La verificacion que quedo pendiente de la 3.1: hasta esta pantalla, ningun
    // presupuesto sobrevivia a descartarBorradoresVacios.
    const p = await crearPresupuesto(db)
    const { router } = await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.type(screen.getByLabelText('Nombre'), 'Daniela Jerez')
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByText('pantalla de mueble')

    await router.navigate('/')

    await waitFor(() => {
      expect(screen.getByRole('list', { name: 'Presupuestos' })).toBeInTheDocument()
    })
    const filas = filasDeInicio()
    expect(filas.length).toBe(1)
    expect(within(filas[0]).getByText('Daniela Jerez')).toBeInTheDocument()
    // Y ya no dice que le falta el cliente.
    expect(within(filas[0]).queryByText('Falta el cliente')).not.toBeInTheDocument()
  })

  test('un borrador sin cliente sigue siendo descartable al volver', async () => {
    const p = await crearPresupuesto(db)
    const { router } = await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))
    await screen.findByText('pantalla de mueble')

    await router.navigate('/')

    await waitFor(() => {
      expect(screen.getByText('Empezá tu primer presupuesto')).toBeInTheDocument()
    })
    expect(await db.presupuestos.count()).toBe(0)
  })
})

describe('volver a entrar', () => {
  test('trae los datos del cliente ya vinculado', async () => {
    const jose = await crearCliente(db, {
      nombre: 'José Peña',
      telefono: '2942477960',
      tipo: 'empresa',
      razonSocial: 'Peña Construcciones SRL',
      cuit: '30712345678',
    })
    const p = await crearPresupuesto(db, jose.id)
    await montar(p.id)

    expect(screen.getByLabelText('Nombre')).toHaveValue('José Peña')
    expect(screen.getByRole('radio', { name: 'Empresa' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText('CUIT')).toHaveValue('30-71234567-8')
    expect(screen.getByText('Se guarda en la ficha de José Peña.')).toBeInTheDocument()
  })
})
