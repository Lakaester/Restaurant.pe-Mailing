// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

import { describe, expect, it } from 'vitest'

import {
  esImagenAdjunto,
  extensionDe,
  formatearBytes,
  LIMITE_ADJUNTO,
  mimeDe,
  validarAdjunto,
} from '../adjuntosCose.ts'

describe('extensionDe', () => {
  it('devuelve la extensión en minúsculas', () => {
    expect(extensionDe('Foto.JPG')).toBe('jpg')
    expect(extensionDe('certificado.pfx')).toBe('pfx')
  })

  it('no confunde un punto inicial con una extensión', () => {
    expect(extensionDe('.env')).toBe('')
    expect(extensionDe('sin-extension')).toBe('')
  })
})

describe('mimeDe', () => {
  it('tipa los certificados por extensión aunque el sistema diga octet-stream', () => {
    expect(mimeDe('certificado.pfx', 'application/octet-stream')).toBe('application/x-pkcs12')
    expect(mimeDe('certificado.P12')).toBe('application/x-pkcs12')
    expect(mimeDe('cadena.pem')).toBe('application/x-pem-file')
    expect(mimeDe('cadena.cer')).toBe('application/x-x509-ca-cert')
  })

  it('respeta el tipo del navegador cuando la extensión no está en la tabla', () => {
    expect(mimeDe('archivo.bin', 'application/vnd.custom')).toBe('application/vnd.custom')
    expect(mimeDe('archivo.bin', 'application/octet-stream')).toBe('application/octet-stream')
    expect(mimeDe('archivo')).toBe('application/octet-stream')
  })
})

describe('esImagenAdjunto', () => {
  it('reconoce solo imágenes raster', () => {
    expect(esImagenAdjunto('foto.PNG')).toBe(true)
    expect(esImagenAdjunto('foto.jpeg')).toBe(true)
    expect(esImagenAdjunto('animacion.gif')).toBe(true)
    expect(esImagenAdjunto('foto.webp')).toBe(true)
  })

  it('excluye SVG, HTML, PDF y certificados', () => {
    expect(esImagenAdjunto('logo.svg')).toBe(false)
    expect(esImagenAdjunto('message.html')).toBe(false)
    expect(esImagenAdjunto('factura.pdf')).toBe(false)
    expect(esImagenAdjunto('certificado.pfx')).toBe(false)
  })
})

describe('formatearBytes', () => {
  it('usa unidades legibles', () => {
    expect(formatearBytes(0)).toBe('0 B')
    expect(formatearBytes(1024)).toBe('1 KB')
    expect(formatearBytes(1536)).toBe('1.5 KB')
    expect(formatearBytes(LIMITE_ADJUNTO)).toBe('10 MB')
  })
})

describe('validarAdjunto', () => {
  it('acepta un .pfx dentro del límite', () => {
    expect(validarAdjunto({ name: 'certificado.pfx', size: 4096 })).toBeNull()
  })

  it('rechaza archivos vacíos o sin nombre', () => {
    expect(validarAdjunto({ name: 'vacio.pdf', size: 0 })).toContain('vacío')
    expect(validarAdjunto({ name: '   ', size: 10 })).toContain('no tiene nombre')
  })

  it('rechaza archivos por encima del límite', () => {
    expect(validarAdjunto({ name: 'grande.zip', size: LIMITE_ADJUNTO + 1 })).toContain('límite')
  })
})
