import { describe, expect, test } from 'vitest'
import type { Cliente } from '../../datos/tipos.ts'
import {
  camposDelTipo,
  cuitCompleto,
  datosDelCliente,
  DIGITOS_CUIT,
  DIGITOS_TELEFONO,
  formatearCuit,
  formatearTelefono,
  formularioDe,
  FORMULARIO_VACIO,
  hayNombre,
  llevaDatosDeEmpresa,
  MAXIMO_SUGERENCIAS,
  mismosCampos,
  MINIMO_PARA_SUGERIR,
  soloDigitos,
  sugerirClientes,
  telefonoRazonable,
  type FormularioCliente,
} from './logica.ts'

const form = (parcial: Partial<FormularioCliente> = {}): FormularioCliente => ({
  ...FORMULARIO_VACIO,
  ...parcial,
})

const cliente = (id: string, nombre: string, parcial: Partial<Cliente> = {}): Cliente => ({
  id,
  nombre,
  tipo: 'particular',
  creadoEn: '2026-08-01T00:00:00.000Z',
  ...parcial,
})

describe('el CUIT', () => {
  test('se queda solo con los digitos', () => {
    expect(soloDigitos('20-12345678-9')).toBe('20123456789')
    expect(soloDigitos('  27 3141592 6 ')).toBe('2731415926')
    expect(soloDigitos('no tiene ninguno')).toBe('')
  })

  test('se formatea XX-XXXXXXXX-X cuando estan los once digitos', () => {
    expect(formatearCuit('20123456789')).toBe('20-12345678-9')
    expect(formatearCuit('20-12345678-9')).toBe('20-12345678-9')
  })

  test('con menos de once se muestra lo que hay, sin guiones', () => {
    // Meter guiones a medio escribir mueve el cursor abajo del dedo.
    expect(formatearCuit('201')).toBe('201')
    expect(formatearCuit('2012345678')).toBe('2012345678')
    expect(formatearCuit('')).toBe('')
  })

  test('con mas de once tampoco se formatea: se ve el numero de mas', () => {
    expect(formatearCuit('201234567890')).toBe('201234567890')
  })

  test('esta completo con exactamente once digitos', () => {
    expect(DIGITOS_CUIT).toBe(11)
    expect(cuitCompleto('20-12345678-9')).toBe(true)
    expect(cuitCompleto('2012345678')).toBe(false)
    expect(cuitCompleto('')).toBe(false)
  })
})

describe('el telefono', () => {
  test('se formatea como los del cuaderno: cuatro, guion, seis', () => {
    // Los dos reales de ANALISIS-CUADERNO.
    expect(formatearTelefono('2942477960')).toBe('2942-477960')
    expect(formatearTelefono('2942-537041')).toBe('2942-537041')
    expect(DIGITOS_TELEFONO).toBe(10)
  })

  test('el 9 del celular queda adelante y separado', () => {
    expect(formatearTelefono('92942645924')).toBe('9 2942-645924')
  })

  test('once digitos que no empiezan con 9 no se formatean', () => {
    // No es el 9 del celular: es un digito de mas, y ponerle el guion igual
    // haria parecer bien formado a un numero que esta mal.
    expect(formatearTelefono('12942645924')).toBe('12942645924')
  })

  test('con cualquier otra cantidad se ve lo que hay', () => {
    expect(formatearTelefono('294247')).toBe('294247')
    expect(formatearTelefono('')).toBe('')
  })

  test('limpia lo que no sea un numero', () => {
    expect(formatearTelefono('2942 477960')).toBe('2942-477960')
    // El +54 del pais suma dos digitos y no se saca: sacarlo seria decidir por
    // el cual sobra. El aviso le dice que le sobran dos y el decide.
    expect(formatearTelefono('+54 2942 47-79-60')).toBe('542942477960')
  })

  test('es razonable con diez, o con once si empieza en 9', () => {
    expect(telefonoRazonable('2942477960')).toBe(true)
    expect(telefonoRazonable('92942645924')).toBe(true)
    expect(telefonoRazonable('294264592')).toBe(false)
    expect(telefonoRazonable('129426459241')).toBe(false)
  })
})

describe('que campos corresponden segun el tipo', () => {
  test('un particular no tiene razon social ni CUIT', () => {
    expect(camposDelTipo('particular')).toStrictEqual(['nombre', 'telefono', 'direccion'])
    expect(llevaDatosDeEmpresa('particular')).toBe(false)
  })

  test('una empresa suma los dos', () => {
    expect(camposDelTipo('empresa')).toStrictEqual([
      'nombre',
      'telefono',
      'direccion',
      'razonSocial',
      'cuit',
    ])
    expect(llevaDatosDeEmpresa('empresa')).toBe(true)
  })
})

describe('lo que se guarda', () => {
  test('recorta los espacios y deja en undefined lo que quedo vacio', () => {
    const datos = datosDelCliente(form({ nombre: '  Milla Norma  ', telefono: '   ' }))
    expect(datos.nombre).toBe('Milla Norma')
    expect(datos.telefono).toBeUndefined()
    expect(datos.direccion).toBeUndefined()
  })

  test('el telefono se guarda en digitos, no con el guion', () => {
    const datos = datosDelCliente(form({ nombre: 'José Peña', telefono: '2942-477960' }))
    expect(datos.telefono).toBe('2942477960')
  })

  test('una empresa guarda razon social y los digitos del CUIT', () => {
    const datos = datosDelCliente(
      form({
        nombre: 'Constructora del Sur',
        tipo: 'empresa',
        razonSocial: 'Constructora del Sur SRL',
        cuit: '30-71234567-8',
      }),
    )
    expect(datos.razonSocial).toBe('Constructora del Sur SRL')
    // Los digitos, no el texto con guiones: el formato es de presentacion.
    expect(datos.cuit).toBe('30712345678')
  })

  test('un particular NOMBRA razon social y CUIT en undefined, no los omite', () => {
    // Es lo que hace que un cliente que dejo de ser empresa se quede sin CUIT
    // de verdad al hacer { ...existente, ...datosDelCliente(form) }, en vez de
    // arrastrarlo escondido hasta el PDF.
    const datos = datosDelCliente(
      form({ nombre: 'José Peña', razonSocial: 'lo que sea', cuit: '30712345678' }),
    )
    expect('razonSocial' in datos).toBe(true)
    expect('cuit' in datos).toBe(true)
    expect(datos.razonSocial).toBeUndefined()
    expect(datos.cuit).toBeUndefined()
  })

  test('solo el nombre decide si hay algo que guardar', () => {
    expect(hayNombre(form({ nombre: 'Daniela' }))).toBe(true)
    expect(hayNombre(form({ nombre: '   ' }))).toBe(false)
    // Con telefono y direccion pero sin nombre, sigue sin haber cliente.
    expect(hayNombre(form({ telefono: '2942477960', direccion: 'Rivadavia 100' }))).toBe(false)
  })
})

describe('el formulario y el cliente guardado', () => {
  test('sin cliente arranca vacio y particular', () => {
    expect(formularioDe(null)).toStrictEqual(FORMULARIO_VACIO)
    expect(FORMULARIO_VACIO.tipo).toBe('particular')
  })

  test('con cliente llena los campos y normaliza el CUIT a digitos', () => {
    expect(
      formularioDe(
        cliente('c1', 'Constructora del Sur', {
          telefono: '2942-477960',
          tipo: 'empresa',
          razonSocial: 'Constructora del Sur SRL',
          cuit: '30-71234567-8',
        }),
      ),
    ).toStrictEqual({
      nombre: 'Constructora del Sur',
      telefono: '2942477960',
      direccion: '',
      tipo: 'empresa',
      razonSocial: 'Constructora del Sur SRL',
      cuit: '30712345678',
    })
  })

  test('los campos que el cliente no tiene quedan en cadena vacia, no en undefined', () => {
    // Un input controlado con undefined adentro se vuelve no controlado a mitad
    // de la carga y React lo avisa por consola.
    const vacio = formularioDe(cliente('c1', 'José Peña'))
    expect(vacio.telefono).toBe('')
    expect(vacio.direccion).toBe('')
    expect(vacio.cuit).toBe('')
  })

  test('mismosCampos ignora el clienteId, que es lo que corta el bucle', () => {
    const a = { ...form({ nombre: 'Daniela' }), clienteId: null }
    const b = { ...form({ nombre: 'Daniela' }), clienteId: 'c1' }
    expect(mismosCampos(a, b)).toBe(true)
    expect(mismosCampos(a, { ...b, nombre: 'Daniela J' })).toBe(false)
    expect(mismosCampos(a, { ...b, tipo: 'empresa' })).toBe(false)
  })
})

describe('el autocompletado', () => {
  const agenda = [
    cliente('c1', 'José Peña'),
    cliente('c2', 'Norma Milla'),
    cliente('c3', 'Daniela Jerez'),
    cliente('c4', 'Pedro Peñaloza'),
  ]

  test('con menos de dos letras no sugiere nada', () => {
    expect(MINIMO_PARA_SUGERIR).toBe(2)
    expect(sugerirClientes(agenda, 'p')).toStrictEqual([])
    expect(sugerirClientes(agenda, '  ')).toStrictEqual([])
  })

  test('encuentra sin tildes y sin importar mayusculas, igual que el buscador', () => {
    expect(sugerirClientes(agenda, 'PENA').map((c) => c.nombre)).toStrictEqual([
      'José Peña',
      'Pedro Peñaloza',
    ])
    expect(sugerirClientes(agenda, 'jose').map((c) => c.nombre)).toStrictEqual(['José Peña'])
  })

  test('busca en cualquier parte del nombre, no solo al principio', () => {
    expect(sugerirClientes(agenda, 'milla').map((c) => c.id)).toStrictEqual(['c2'])
  })

  test('no sugiere al que ya esta vinculado', () => {
    // Ofrecerle lo que ya eligio, arriba del campo que esta corrigiendo.
    expect(sugerirClientes(agenda, 'pena', 'c1').map((c) => c.id)).toStrictEqual(['c4'])
  })

  test('corta en cinco: con el teclado abierto no entran mas', () => {
    const muchos = Array.from({ length: 20 }, (_, i) => cliente(`x${i}`, `Perez ${i}`))
    expect(sugerirClientes(muchos, 'perez').length).toBe(MAXIMO_SUGERENCIAS)
  })
})
