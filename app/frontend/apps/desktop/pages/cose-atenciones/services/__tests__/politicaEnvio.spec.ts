// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

import { describe, expect, it } from 'vitest'

import { decidirEnvio, modoEnvio, VARIABLE_ENVIO } from '../politicaEnvio.ts'

const abierta = {
  modo: 'habilitado' as const,
  texto: 'hola',
  destinatario: 'a@b.pe',
  ticketCerrado: false,
}

describe('barrera de salida de correo', () => {
  it('solo se habilita con el valor exacto', () => {
    expect(modoEnvio(undefined)).toBe('bloqueado')
    expect(modoEnvio('')).toBe('bloqueado')
    expect(modoEnvio('true')).toBe('bloqueado')
    expect(modoEnvio(' HABILITADO ')).toBe('habilitado')
    expect(VARIABLE_ENVIO).toBe('VITE_COSE_ENVIO_CORREO')
  })

  it('bloquea aunque haya destinatario y texto', () => {
    const decision = decidirEnvio({ ...abierta, modo: 'bloqueado' })
    expect(decision.permitido).toBe(false)
    expect(decision.motivo).not.toBeNull()
  })

  it('con barrera levantada, exige destinatario y texto', () => {
    expect(decidirEnvio({ ...abierta, destinatario: null }).permitido).toBe(false)
    expect(decidirEnvio({ ...abierta, texto: '  ' }).permitido).toBe(false)
    expect(decidirEnvio(abierta).permitido).toBe(true)
  })

  it('no permite responder una atención cerrada aunque todo lo demás esté listo', () => {
    const decision = decidirEnvio({ ...abierta, ticketCerrado: true })
    expect(decision.permitido).toBe(false)
    expect(decision.motivo).toContain('cerrada')
    expect(decision.motivo).toContain('Reábala')
  })
})
