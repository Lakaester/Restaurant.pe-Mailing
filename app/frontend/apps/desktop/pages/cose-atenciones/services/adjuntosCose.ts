// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

/* eslint-disable zammad/zammad-detect-translatable-string --
   C.O.S.E. es una interfaz solo en español y sus textos no forman parte del
   catálogo de traducción de Zammad (fuente en inglés). Ver docs/decisiones.md
   (D-010). */

/**
 * Preparación de adjuntos para `POST /ticket_articles`.
 *
 * Zammad acepta los adjuntos dentro del propio artículo:
 *   attachments: [{ filename, 'mime-type', data: <base64 sin prefijo> }]
 * Así el artículo y sus archivos se guardan en una sola operación, sin depender
 * de `upload_caches`.
 *
 * El contenido vive en memoria y solo viaja a la API: no se escribe en logs ni
 * se incluye en mensajes de error.
 */

export const LIMITE_ADJUNTO = 10 * 1024 * 1024
export const MAX_ADJUNTOS = 10

/** MIME explícito por extensión: `.p12`/`.pfx` no llegan tipados desde Windows. */
const MIME_POR_EXTENSION: Record<string, string> = {
  p12: 'application/x-pkcs12',
  pfx: 'application/x-pkcs12',
  cer: 'application/x-x509-ca-cert',
  crt: 'application/x-x509-ca-cert',
  der: 'application/x-x509-ca-cert',
  pem: 'application/x-pem-file',
  key: 'application/x-pem-file',
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  txt: 'text/plain',
  csv: 'text/csv',
  xml: 'application/xml',
  json: 'application/json',
  zip: 'application/zip',
  rar: 'application/vnd.rar',
  '7z': 'application/x-7z-compressed',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

export interface AdjuntoPreparado {
  id: string
  nombre: string
  tamano: number
  tipo: string
  data: string
}

/** Forma exacta que espera `CreatesTicketArticles#article_create_attachments_params`. */
export interface AdjuntoSalida {
  filename: string
  'mime-type': string
  data: string
}

let secuencia = 0

function nuevoId(): string {
  secuencia += 1
  return `adj-${Date.now()}-${secuencia}`
}

export function extensionDe(nombre: string): string {
  const punto = nombre.lastIndexOf('.')
  return punto > 0 ? nombre.slice(punto + 1).toLowerCase() : ''
}

const EXTENSIONES_IMAGEN = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp'])

/** Solo imágenes raster se muestran como miniatura; SVG queda fuera. */
export function esImagenAdjunto(nombre: string): boolean {
  return EXTENSIONES_IMAGEN.has(extensionDe(nombre))
}

export function mimeDe(nombre: string, declarado?: string | null): string {
  const porExtension = MIME_POR_EXTENSION[extensionDe(nombre)]
  if (porExtension) return porExtension
  const tipo = (declarado ?? '').trim().toLowerCase()
  return tipo && tipo !== 'application/octet-stream' ? tipo : 'application/octet-stream'
}

export function formatearBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const unidades = ['B', 'KB', 'MB', 'GB']
  let valor = bytes
  let indice = 0
  while (valor >= 1024 && indice < unidades.length - 1) {
    valor /= 1024
    indice += 1
  }
  const decimales = Number.isInteger(valor) ? 0 : 1
  return `${valor.toFixed(decimales)} ${unidades[indice]}`
}

export function validarAdjunto(archivo: { name: string; size: number }): string | null {
  if (!archivo.name.trim()) return 'El archivo no tiene nombre.'
  if (!archivo.size) return `«${archivo.name}» está vacío.`
  if (archivo.size > LIMITE_ADJUNTO) {
    return `«${archivo.name}» supera el límite de ${formatearBytes(LIMITE_ADJUNTO)}.`
  }
  return null
}

/** Base64 sin el prefijo `data:*;base64,` que exige la API. */
export function leerBase64(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader()
    lector.onerror = () => rechazar(new Error(`No se pudo leer «${archivo.name}».`))
    lector.onload = () => {
      const resultado = String(lector.result ?? '')
      const coma = resultado.indexOf(',')
      resolver(coma >= 0 ? resultado.slice(coma + 1) : resultado)
    }
    lector.readAsDataURL(archivo)
  })
}

export async function prepararAdjunto(archivo: File): Promise<AdjuntoPreparado> {
  const problema = validarAdjunto(archivo)
  if (problema) throw new Error(problema)
  return {
    id: nuevoId(),
    nombre: archivo.name,
    tamano: archivo.size,
    tipo: mimeDe(archivo.name, archivo.type),
    data: await leerBase64(archivo),
  }
}

export function adjuntosParaApi(adjuntos: AdjuntoPreparado[]): AdjuntoSalida[] {
  return adjuntos.map((adjunto) => ({
    filename: adjunto.nombre,
    'mime-type': adjunto.tipo,
    data: adjunto.data,
  }))
}
