// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

/**
 * Reglas puras de la vista Atenciones: filtrado, agrupación de estados,
 * clasificación oficial, dominio y saneado del cuerpo de los artículos.
 * Sin dependencias de Vue ni de red, para poder probarlas de forma aislada.
 */

import { CATALOGO_COSE, type CatalogoCategoria } from '../catalog/catalogo-cose.ts'

export type GrupoEstado = 'abiertos' | 'pendientes' | 'cerrados'
export type FiltroEstado = 'todos' | GrupoEstado
export type FiltroCanal = 'todos' | 'email'

export interface FiltrosAtencion {
  texto: string
  soloMias: boolean
  estado: FiltroEstado
  canal: FiltroCanal
}

export interface AtencionFila {
  id: number
  numero: string
  titulo: string
  estado: string
  grupo: GrupoEstado
  propietario: string | null
  propietarioId: number | null
  cliente: string
  canal: string
  actualizado: string
  creado?: string | null
  prioridad?: string | null
  clasificacion: string | null
  categoria: string | null
  dominio: string | null
}

export function grupoDeEstado(nombre: string): GrupoEstado {
  const estado = nombre.trim().toLowerCase()
  if (estado === 'closed' || estado === 'merged' || estado === 'removed') return 'cerrados'
  if (estado.startsWith('pending')) return 'pendientes'
  return 'abiertos'
}

const TIPOS_ESTADO_CERRADOS = new Set(['closed', 'merged', 'removed'])

/**
 * Detecta un estado cerrado por su tipo (que viene de `/ticket_states?expand=true`).
 * Si el backend no aporta el tipo, cae al nombre del estado; así un estado
 * personalizado con tipo `closed` sigue considerándose cerrado.
 */
export function esEstadoCerrado(
  estado: { state_type?: string | null; name?: string | null } | null | undefined,
): boolean {
  const tipo = (estado?.state_type ?? '').trim().toLowerCase()
  if (tipo) return TIPOS_ESTADO_CERRADOS.has(tipo)
  return grupoDeEstado(estado?.name ?? '') === 'cerrados'
}

export function filtrarAtenciones(
  filas: AtencionFila[],
  filtros: FiltrosAtencion,
  meId: number | null,
): AtencionFila[] {
  const texto = filtros.texto.trim().toLowerCase()
  return filas.filter((fila) => {
    if (filtros.estado !== 'todos' && fila.grupo !== filtros.estado) return false
    if (filtros.canal !== 'todos' && fila.canal.toLowerCase() !== filtros.canal) return false
    if (filtros.soloMias && (meId === null || fila.propietarioId !== meId)) return false
    if (texto) {
      const coincide = [fila.numero, fila.titulo, fila.cliente]
        .some((valor) => valor.toLowerCase().includes(texto))
      if (!coincide) return false
    }
    return true
  })
}

export function contarPorGrupo(filas: AtencionFila[]): Record<GrupoEstado, number> {
  const conteo: Record<GrupoEstado, number> = { abiertos: 0, pendientes: 0, cerrados: 0 }
  filas.forEach((fila) => {
    conteo[fila.grupo] += 1
  })
  return conteo
}

/**
 * Normaliza un dominio escrito a mano: quita esquema, `www.`, ruta y espacios.
 * Devuelve cadena vacía si no es un dominio con al menos un punto.
 */
export function normalizarDominio(valor: string | null | undefined): string {
  let dominio = (valor ?? '').trim().toLowerCase()
  dominio = dominio.replace(/^[a-z]+:\/\//, '')
  dominio = dominio.split(/[/?#]/)[0] ?? ''
  dominio = dominio.replace(/^www\./, '')
  dominio = dominio.replace(/\.+$/, '')
  const etiqueta = '[a-z0-9](?:[a-z0-9-]*[a-z0-9])?'
  const patron = new RegExp(`^${etiqueta}(?:\\.${etiqueta})+$`)
  return patron.test(dominio) ? dominio : ''
}

/**
 * Dominio de negocio vinculado a una atención.
 *
 * El correo del remitente no participa: un cliente puede escribir desde Gmail
 * y pertenecer a `demo.restaurant.pe`. Por eso solo se acepta un subdominio
 * dentro de `restaurant.pe`; la raíz no identifica a un negocio concreto.
 */
export const DOMINIO_RAIZ = 'restaurant.pe'

export function dominioNegocioValido(valor: string | null | undefined): string {
  const dominio = normalizarDominio(valor)
  const sufijo = `.${DOMINIO_RAIZ}`
  if (!dominio.endsWith(sufijo)) return ''
  const subdominio = dominio.slice(0, -sufijo.length)
  return subdominio ? dominio : ''
}

export type FaltanteCierre = 'clasificacion' | 'dominio'

export interface RequisitosCierre {
  clasificado: boolean
  dominioVinculado: boolean
  faltantes: FaltanteCierre[]
}

/**
 * Requisitos para cerrar una atención en la vista C.O.S.E.
 *
 * La clasificación debe ser el par completo que escribe el botón «Categorizar»
  * (hoja y categoría padre). El dominio debe ser el de negocio del cliente,
  * guardado en el ticket y con subdominio de restaurant.pe; el correo con el
  * que escribió no sirve para vincularlo.
 */
export function requisitosDeCierre(
  ticket: {
    categoria_subcategoria?: string | null
    cose_categoria?: string | null
    dominio?: string | null
  } | null | undefined,
): RequisitosCierre {
  const clasificado = Boolean(
    (ticket?.categoria_subcategoria ?? '').trim() && (ticket?.cose_categoria ?? '').trim(),
  )
  const dominioVinculado = Boolean(dominioNegocioValido(ticket?.dominio))
  const faltantes: FaltanteCierre[] = []
  if (!clasificado) faltantes.push('clasificacion')
  if (!dominioVinculado) faltantes.push('dominio')
  return { clasificado, dominioVinculado, faltantes }
}

const ETIQUETAS_HTML_PERMITIDAS = new Set([
  'p', 'br', 'div', 'span', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'blockquote', 'a',
])

const ENLACE_SEGURO = /^(https?:\/\/|mailto:)/i

/** Estilos presentacionales seguros que conservan la maquetación del correo. */
const ESTILOS_PERMITIDOS = new Set([
  'color', 'background-color', 'font-size', 'font-family', 'font-weight',
  'font-style', 'text-align', 'text-decoration', 'line-height',
  'letter-spacing', 'white-space', 'vertical-align',
  'width', 'max-width', 'min-width', 'height',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
  'border-color', 'border-width', 'border-style', 'border-collapse', 'border-spacing',
])

const ATRIBUTOS_POR_ETIQUETA: Record<string, string[]> = {
  a: ['href', 'style'],
  table: ['align', 'border', 'cellpadding', 'cellspacing', 'width', 'bgcolor', 'style'],
  td: ['align', 'valign', 'colspan', 'rowspan', 'width', 'bgcolor', 'style'],
  th: ['align', 'valign', 'colspan', 'rowspan', 'width', 'bgcolor', 'style'],
}

function estiloSeguro(valor: string): string {
  return valor
    .split(';')
    .map((declaracion) => {
      const separador = declaracion.indexOf(':')
      if (separador < 0) return ''
      const propiedad = declaracion.slice(0, separador).trim().toLowerCase()
      const contenido = declaracion.slice(separador + 1).trim()
      if (!ESTILOS_PERMITIDOS.has(propiedad) || !contenido || contenido.length > 200) return ''
      if (/url\(|expression|javascript|@import|behavior|-moz-binding/i.test(contenido)) return ''
      return `${propiedad}: ${contenido}`
    })
    .filter(Boolean)
    .join('; ')
}

/**
 * Versión HTML de un correo, saneada para mostrarla inline.
 *
 * No ejecuta scripts ni carga recursos: se eliminan las etiquetas peligrosas,
 * los atributos de evento y los estilos no presentacionales. Se conservan los
 * estilos inline seguros (colores, padding, bordes, anchos) porque muchos
 * correos usan tablas anidadas para maquetar y sin ellos se ve una rejilla.
 * Las imágenes remotas se sustituyen por texto; las etiquetas desconocidas se
 * desenvolvieron para no perder contenido.
 */
export function htmlSeguro(
  cuerpo: string,
  tipoContenido: string | null | undefined,
): string {
  if (!cuerpo) return ''
  if ((tipoContenido ?? '').trim().toLowerCase() !== 'text/html') return ''

  const documento = new DOMParser().parseFromString(cuerpo, 'text/html')
  documento
    .querySelectorAll(
      'script, style, head, title, noscript, iframe, object, embed, form, input, button, select, textarea, svg, math, video, audio, source, link, meta, base',
    )
    .forEach((nodo) => nodo.remove())

  documento.body.querySelectorAll('*').forEach((nodo) => {
    const etiqueta = nodo.tagName.toLowerCase()
    if (etiqueta === 'img') {
      nodo.replaceWith(documento.createTextNode('[Imagen externa bloqueada] '))
      return
    }
    if (!ETIQUETAS_HTML_PERMITIDAS.has(etiqueta)) {
      nodo.replaceWith(...Array.from(nodo.childNodes))
      return
    }

    const originales = new Map<string, string>()
    Array.from(nodo.attributes).forEach((atributo) => {
      originales.set(atributo.name.toLowerCase(), atributo.value)
      nodo.removeAttribute(atributo.name)
    })

    const permitidos = [...(ATRIBUTOS_POR_ETIQUETA[etiqueta] ?? []), 'style']
    permitidos.forEach((nombre) => {
      if (nombre === 'href') return
      const valor = originales.get(nombre)
      if (valor === undefined) return
      nodo.setAttribute(nombre, nombre === 'style' ? estiloSeguro(valor) : valor)
    })

    const enlace = originales.get('href')
    if (etiqueta === 'a' && enlace && ENLACE_SEGURO.test(enlace.trim())) {
      nodo.setAttribute('href', enlace.trim())
      nodo.setAttribute('rel', 'noopener noreferrer')
      nodo.setAttribute('target', '_blank')
    }
  })

  return documento.body?.innerHTML ?? ''
}

/**
 * Un `value` puede repetirse entre categorías (3 casos). Por eso la búsqueda
 * exige el par completo; nunca se infiere la categoría desde el `value`.
 */
export function buscarSubcategoria(
  categoria: string,
  subcategoria: string,
  catalogo: CatalogoCategoria[] = CATALOGO_COSE,
): { value: string } | null {
  const padre = catalogo.find((c) => c.categoria === categoria)
  const hija = padre?.subcategorias.find((s) => s.label === subcategoria)
  return hija ? { value: hija.value } : null
}

/** Nombre legible de una hoja a partir del par. Sin categoría, no se adivina. */
export function nombreDeSubcategoria(
  categoria: string | null | undefined,
  value: string | null | undefined,
  catalogo: CatalogoCategoria[] = CATALOGO_COSE,
): string | null {
  if (!categoria || !value) return null
  const padre = catalogo.find((c) => c.categoria === categoria)
  return padre?.subcategorias.find((s) => s.value === value)?.label ?? null
}

/**
 * Valores del catálogo que aparecen en más de una categoría. Con ellos el
 * `value` solo no basta para reconstruir el par.
 */
export function valoresRepetidos(catalogo: CatalogoCategoria[] = CATALOGO_COSE): string[] {
  const apariciones = new Map<string, number>()
  catalogo.forEach((c) =>
    c.subcategorias.forEach((s) => apariciones.set(s.value, (apariciones.get(s.value) ?? 0) + 1)),
  )
  return [...apariciones.entries()].filter(([, n]) => n > 1).map(([valor]) => valor)
}

/** Texto plano de un cuerpo de artículo. DOMParser no ejecuta scripts ni carga recursos. */
export function textoDeCuerpo(cuerpo: string, tipoContenido: string | null | undefined): string {
  if (!cuerpo) return ''
  if ((tipoContenido ?? '').toLowerCase() !== 'text/html') return cuerpo
  const documento = new DOMParser().parseFromString(cuerpo, 'text/html')
  documento.querySelectorAll('style, script, head, title, noscript').forEach((nodo) => nodo.remove())

  // El documento de DOMParser no está renderizado, así que `innerText` no
  // introduce saltos y los párrafos quedan pegados («ALLÁCristian Arbulú»).
  // Se marcan los saltos explícitos y los bloques antes de extraer el texto.
  documento.querySelectorAll('br').forEach((nodo) => nodo.replaceWith('\n'))
  documento.querySelectorAll('td, th').forEach((nodo) => nodo.append(' '))
  documento
    .querySelectorAll(
      'p, div, li, tr, h1, h2, h3, h4, h5, h6, blockquote, pre, section, article, header, footer',
    )
    .forEach((nodo) => nodo.append('\n'))

  return (documento.body?.textContent ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

const PATRON_CORREO = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/

/** Correo escrito a mano, normalizado. Cadena vacía si no es válido. */
export function normalizarCorreo(valor: string | null | undefined): string {
  const correo = (valor ?? '').trim().replace(/^mailto:/i, '').toLowerCase()
  return PATRON_CORREO.test(correo) ? correo : ''
}

const ETIQUETAS_CANAL: Record<string, string> = {
  email: 'Correo',
  phone: 'Teléfono',
  web: 'Web',
  note: 'Nota',
  sms: 'SMS',
  fax: 'Fax',
  chat: 'Chat',
  twitter: 'X',
  facebook: 'Facebook',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
}

/** Etiqueta legible del canal real del ticket. Nunca se asume «Correo». */
export function etiquetaCanal(canal: string | null | undefined): string {
  const valor = (canal ?? '').trim().toLowerCase()
  if (!valor) return ''
  return ETIQUETAS_CANAL[valor] ?? valor.charAt(0).toUpperCase() + valor.slice(1)
}

/** Nombre visible del cliente: nunca deja la línea vacía. */
export function nombreVisible(
  nombre: string | null | undefined,
  email: string | null | undefined,
): string {
  const texto = (nombre ?? '').trim()
  if (texto) return texto
  return (email ?? '').trim() || 'Cliente sin nombre'
}

/**
 * Correo que aporta información aparte del nombre. Cuando el cliente se llama
 * igual que su correo, se muestra una sola vez y no se duplica en la cabecera.
 */
export function correoSeparado(
  nombre: string | null | undefined,
  email: string | null | undefined,
): string {
  const correo = (email ?? '').trim()
  if (!correo) return ''
  return correo.toLowerCase() === (nombre ?? '').trim().toLowerCase() ? '' : correo
}

export function formatearFecha(valor: string | null | undefined): string {
  if (!valor) return '—'
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return '—'
  return fecha.toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Una página más solo existe si ya hay menos filas cargadas que el total. */
export function hayPaginaSiguiente(cargadas: number, total: number): boolean {
  return total > 0 && cargadas < total
}
