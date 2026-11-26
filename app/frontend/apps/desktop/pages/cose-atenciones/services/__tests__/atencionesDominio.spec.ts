// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

import { describe, expect, it } from 'vitest'

import { CATALOGO_COSE } from '../../catalog/catalogo-cose.ts'
import {
  buscarSubcategoria,
  contarPorGrupo,
  correoSeparado,
  dominioNegocioValido,
  esEstadoCerrado,
  etiquetaCanal,
  filtrarAtenciones,
  grupoDeEstado,
  hayPaginaSiguiente,
  htmlSeguro,
  nombreDeSubcategoria,
  nombreVisible,
  normalizarCorreo,
  normalizarDominio,
  requisitosDeCierre,
  textoDeCuerpo,
  valoresRepetidos,
  type AtencionFila,
  type FiltrosAtencion,
} from '../atencionesDominio.ts'

const base: FiltrosAtencion = { texto: '', soloMias: false, estado: 'todos', canal: 'todos' }

const filas: AtencionFila[] = [
  { id: 1, numero: '1001', titulo: 'Factura duplicada', estado: 'new', grupo: 'abiertos', propietario: 'ana', propietarioId: 7, cliente: 'Juan Pérez', canal: 'email', actualizado: '2026-11-17T10:00:00Z', clasificacion: null, categoria: null, dominio: null },
  { id: 2, numero: '1002', titulo: 'Error web', estado: 'pending reminder', grupo: 'pendientes', propietario: null, propietarioId: null, cliente: 'Rosa Díaz', canal: 'email', actualizado: '2026-11-17T09:00:00Z', clasificacion: 'error_web', categoria: 'SOFTWARE', dominio: 'rosa.pe' },
  { id: 3, numero: '1003', titulo: 'Cierre antiguo', estado: 'closed', grupo: 'cerrados', propietario: 'ana', propietarioId: 7, cliente: 'Luis Ramos', canal: 'phone', actualizado: '2026-11-16T09:00:00Z', clasificacion: null, categoria: null, dominio: null },
]

describe('grupoDeEstado', () => {
  it('agrupa los estados de Zammad en abiertos, pendientes y cerrados', () => {
    expect(grupoDeEstado('new')).toBe('abiertos')
    expect(grupoDeEstado('open')).toBe('abiertos')
    expect(grupoDeEstado('pending reminder')).toBe('pendientes')
    expect(grupoDeEstado('pending close')).toBe('pendientes')
    expect(grupoDeEstado('closed')).toBe('cerrados')
    expect(grupoDeEstado('merged')).toBe('cerrados')
  })
})

describe('filtrarAtenciones', () => {
  it('sin filtros devuelve todas las filas', () => {
    expect(filtrarAtenciones(filas, base, 7)).toHaveLength(3)
  })

  it('busca por número, asunto o cliente sin distinguir mayúsculas', () => {
    expect(filtrarAtenciones(filas, { ...base, texto: '1002' }, 7).map((f) => f.id)).toEqual([2])
    expect(filtrarAtenciones(filas, { ...base, texto: 'FACTURA' }, 7).map((f) => f.id)).toEqual([1])
    expect(filtrarAtenciones(filas, { ...base, texto: 'rosa' }, 7).map((f) => f.id)).toEqual([2])
  })

  it('filtra por estado agrupado', () => {
    expect(filtrarAtenciones(filas, { ...base, estado: 'cerrados' }, 7).map((f) => f.id)).toEqual([3])
    expect(filtrarAtenciones(filas, { ...base, estado: 'pendientes' }, 7).map((f) => f.id)).toEqual([2])
  })

  it('"asignadas a mí" usa el identificador del agente, no el nombre', () => {
    expect(filtrarAtenciones(filas, { ...base, soloMias: true }, 7).map((f) => f.id)).toEqual([1, 3])
    expect(filtrarAtenciones(filas, { ...base, soloMias: true }, null)).toEqual([])
  })

  it('filtra por canal de correo', () => {
    expect(filtrarAtenciones(filas, { ...base, canal: 'email' }, 7).map((f) => f.id)).toEqual([1, 2])
  })

  it('combina filtros', () => {
    expect(filtrarAtenciones(filas, { ...base, soloMias: true, estado: 'abiertos' }, 7).map((f) => f.id)).toEqual([1])
  })

  it('contarPorGrupo cuenta por grupo', () => {
    expect(contarPorGrupo(filas)).toEqual({ abiertos: 1, pendientes: 1, cerrados: 1 })
  })
})

describe('catálogo oficial', () => {
  it('contiene 13 categorías y 65 subcategorías', () => {
    expect(CATALOGO_COSE).toHaveLength(13)
    expect(CATALOGO_COSE.reduce((n, c) => n + c.subcategorias.length, 0)).toBe(65)
  })

  it('reconoce exactamente tres valores repetidos entre categorías', () => {
    expect(valoresRepetidos().sort()).toEqual(
      ['caída_del_servidor', 'cambio_de_razón_social', 'redes_y_conexiones'].sort(),
    )
  })

  it('exige el par completo; una combinación inexistente no se acepta', () => {
    expect(buscarSubcategoria('FACTURACIÓN ELECTRÓNICA', 'Ajustes FE')).toEqual({ value: 'ajustes_fe' })
    expect(buscarSubcategoria('FACTURACIÓN ELECTRÓNICA', 'Error web')).toBeNull()
    expect(buscarSubcategoria('NO EXISTE', 'Ajustes FE')).toBeNull()
  })

  it('distingue el valor repetido según la categoría', () => {
    expect(buscarSubcategoria('FACTURACIÓN ELECTRÓNICA', 'Cambio de razón social')?.value).toBe('cambio_de_razón_social')
    expect(buscarSubcategoria('ADMINISTRATIVO', 'Cambio de razón social')?.value).toBe('cambio_de_razón_social')
  })

  it('reconstruye el nombre solo con el par completo', () => {
    expect(nombreDeSubcategoria('SERVIDOR', 'redes_y_conexiones')).toBe('Redes y conexiones')
    expect(nombreDeSubcategoria('OPERATIVO', 'redes_y_conexiones')).toBe('Redes y conexiones')
    expect(nombreDeSubcategoria(null, 'redes_y_conexiones')).toBeNull()
    expect(nombreDeSubcategoria('SERVIDOR', 'ajustes_fe')).toBeNull()
  })
})

describe('dominio', () => {
  it('normaliza un dominio escrito a mano', () => {
    expect(normalizarDominio(' HTTPS://WWW.Restaurant.com.pe/ruta ')).toBe('restaurant.com.pe')
    expect(normalizarDominio('cliente-externo.example')).toBe('cliente-externo.example')
  })

  it('rechaza dominios sin punto o con espacios internos', () => {
    expect(normalizarDominio('intranet')).toBe('')
    expect(normalizarDominio('a b.com')).toBe('')
    expect(normalizarDominio(null)).toBe('')
  })

  it('acepta solo subdominios del negocio dentro de restaurant.pe', () => {
    expect(dominioNegocioValido('demo.restaurant.pe')).toBe('demo.restaurant.pe')
    expect(dominioNegocioValido(' https://www.Cliente.restaurant.pe/ruta ')).toBe(
      'cliente.restaurant.pe',
    )
    expect(dominioNegocioValido('uno.dos.restaurant.pe')).toBe('uno.dos.restaurant.pe')
  })

  it('rechaza la raíz, dominios de correo y otras raíces', () => {
    expect(dominioNegocioValido('restaurant.pe')).toBe('')
    expect(dominioNegocioValido('gmail.com')).toBe('')
    expect(dominioNegocioValido('demo.restaurant.com.pe')).toBe('')
    expect(dominioNegocioValido('demo.restaurant.pe.mx')).toBe('')
    expect(dominioNegocioValido(null)).toBe('')
  })
})

describe('paginación', () => {
  it('ofrece otra página solo si quedan filas', () => {
    expect(hayPaginaSiguiente(25, 50)).toBe(true)
    expect(hayPaginaSiguiente(50, 50)).toBe(false)
    expect(hayPaginaSiguiente(4, 4)).toBe(false)
    expect(hayPaginaSiguiente(0, 0)).toBe(false)
  })
})

describe('textoDeCuerpo', () => {
  it('no ejecuta ni muestra scripts de un correo HTML', () => {
    const texto = textoDeCuerpo('<p>Hola</p><script>alert(1)</script><style>p{}</style>', 'text/html')
    expect(texto).toContain('Hola')
    expect(texto).not.toContain('alert')
    expect(texto).not.toContain('p{}')
  })

  it('separa bloques y saltos explícitos sin dejar párrafos pegados', () => {
    const html =
      '<div>ALLÁ</div><div>Cristian Arbulú</div><p>Jefe del área<br>Restaurante.pe</p>'
    expect(textoDeCuerpo(html, 'text/html')).toBe(
      'ALLÁ\nCristian Arbulú\nJefe del área\nRestaurante.pe',
    )
  })

  it('separa celdas de una tabla y no duplica líneas vacías', () => {
    const html = '<table><tr><td>RUC</td><td>20123456789</td></tr></table><div><div>Fin</div></div>'
    expect(textoDeCuerpo(html, 'text/html')).toBe('RUC 20123456789\nFin')
  })

  it('conserva el texto plano tal cual', () => {
    expect(textoDeCuerpo('línea 1\nlínea 2', 'text/plain')).toBe('línea 1\nlínea 2')
  })
})

describe('htmlSeguro', () => {
  const html =
    '<div style="color:red;position:fixed;background:url(http://x)">' +
    '<p>Hola <b>Mundo</b></p><script>alert(1)</script>' +
    '<a href="javascript:alert(2)" onclick="x()">enlace</a>' +
    '<img src="https://ejemplo.com/pixel.gif" alt="seguimiento"></div>'

  const resultado = htmlSeguro(html, 'text/html')

  it('conserva el formato y los estilos presentacionales seguros', () => {
    expect(resultado).toContain('<p>Hola <b>Mundo</b></p>')
    expect(resultado).not.toContain('alert')
    expect(resultado).toContain('color: red')
    expect(resultado).not.toContain('position')
    expect(resultado).not.toContain('url(')
  })

  it('solo permite enlaces seguros y bloquea imágenes remotas', () => {
    expect(resultado).not.toContain('onclick')
    expect(resultado).not.toContain('javascript:')
    expect(resultado).not.toContain('<img')
    expect(resultado).toContain('Imagen externa bloqueada')
  })

  it('conserva atributos de maquetación y bordes inline del correo', () => {
    const tabla = htmlSeguro(
      '<table align="center" cellpadding="0" style="border:1px solid #e1e4e8;behavior:url(x)">' +
        '<tr><td style="padding:16px">Hola</td></tr></table>',
      'text/html',
    )
    expect(tabla).toContain('align="center"')
    expect(tabla).toContain('cellpadding="0"')
    expect(tabla).toContain('border: 1px solid #e1e4e8')
    expect(tabla).toContain('padding: 16px')
    expect(tabla).not.toContain('behavior')
  })

  it('devuelve vacío para texto plano', () => {
    expect(htmlSeguro('<p>Hola</p>', 'text/plain')).toBe('')
    expect(htmlSeguro('', 'text/html')).toBe('')
  })

  it('desenvuelve etiquetas desconocidas sin perder el texto', () => {
    const limpio = htmlSeguro('<font color="red">Hola</font><center>Fin</center>', 'text/html')
    expect(limpio).toContain('Hola')
    expect(limpio).toContain('Fin')
    expect(limpio).not.toContain('font')
  })
})

describe('normalizarCorreo', () => {
  it('acepta direcciones válidas y las normaliza', () => {
    expect(normalizarCorreo('  Otro@Dominio.COM ')).toBe('otro@dominio.com')
    expect(normalizarCorreo('mailto:soporte@restaurant.pe')).toBe('soporte@restaurant.pe')
  })

  it('rechaza direcciones incompletas o con separadores', () => {
    expect(normalizarCorreo('sin-arroba')).toBe('')
    expect(normalizarCorreo('a@b')).toBe('')
    expect(normalizarCorreo('a@b.com, c@d.com')).toBe('')
    expect(normalizarCorreo(null)).toBe('')
  })
})

describe('identidad y canal', () => {
  it('no repite el correo cuando el cliente se llama igual', () => {
    expect(nombreVisible('carbulu@restaurant.pe', 'carbulu@restaurant.pe')).toBe(
      'carbulu@restaurant.pe',
    )
    expect(correoSeparado('carbulu@restaurant.pe', 'carbulu@restaurant.pe')).toBe('')
  })

  it('muestra el correo aparte cuando aporta información', () => {
    expect(nombreVisible('Cristian Arbulú', 'carbulu@restaurant.pe')).toBe('Cristian Arbulú')
    expect(correoSeparado('Cristian Arbulú', 'carbulu@restaurant.pe')).toBe(
      'carbulu@restaurant.pe',
    )
  })

  it('usa el correo como nombre si el ticket no trae cliente', () => {
    expect(nombreVisible(null, 'carbulu@restaurant.pe')).toBe('carbulu@restaurant.pe')
    expect(nombreVisible('', '')).toBe('Cliente sin nombre')
  })

  it('etiqueta el canal real y no asume correo', () => {
    expect(etiquetaCanal('email')).toBe('Correo')
    expect(etiquetaCanal('phone')).toBe('Teléfono')
    expect(etiquetaCanal('')).toBe('')
    expect(etiquetaCanal(null)).toBe('')
  })
})

describe('esEstadoCerrado', () => {
  it('usa el tipo de estado cuando está disponible', () => {
    expect(esEstadoCerrado({ name: 'resuelto', state_type: 'closed' })).toBe(true)
    expect(esEstadoCerrado({ name: 'fusionado', state_type: 'merged' })).toBe(true)
    expect(esEstadoCerrado({ name: 'pending close', state_type: 'pending action' })).toBe(false)
    expect(esEstadoCerrado({ name: 'open', state_type: 'open' })).toBe(false)
  })

  it('cae al nombre si el backend no aporta el tipo', () => {
    expect(esEstadoCerrado({ name: 'closed' })).toBe(true)
    expect(esEstadoCerrado({ name: 'removed' })).toBe(true)
    expect(esEstadoCerrado({ name: 'new' })).toBe(false)
    expect(esEstadoCerrado(null)).toBe(false)
  })
})

describe('requisitosDeCierre', () => {
  const completo = {
    categoria_subcategoria: 'caida_del_servidor',
    cose_categoria: 'OPERATIVO',
    dominio: 'demo.restaurant.pe',
  }

  it('permite cerrar solo con la clasificación completa y el dominio de negocio', () => {
    expect(requisitosDeCierre(completo)).toEqual({
      clasificado: true,
      dominioVinculado: true,
      faltantes: [],
    })
  })

  it('exige la categoría padre, no solo la hoja', () => {
    const resultado = requisitosDeCierre({ ...completo, cose_categoria: '' })
    expect(resultado.faltantes).toEqual(['clasificacion'])
  })

  it('no cuenta como vínculo el dominio del correo ni la raíz restaurant.pe', () => {
    expect(requisitosDeCierre({ ...completo, dominio: '' }).faltantes).toEqual(['dominio'])
    expect(requisitosDeCierre({ ...completo, dominio: 'gmail.com' }).faltantes).toEqual(['dominio'])
    expect(requisitosDeCierre({ ...completo, dominio: 'restaurant.pe' }).faltantes).toEqual([
      'dominio',
    ])
    expect(requisitosDeCierre({ ...completo, dominio: 'www.demo.restaurant.pe/ruta' }).faltantes).toEqual([])
  })

  it('informa de los dos faltantes a la vez', () => {
    expect(requisitosDeCierre({ categoria_subcategoria: null, dominio: null }).faltantes).toEqual([
      'clasificacion',
      'dominio',
    ])
  })
})
