// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

import { describe, expect, it } from 'vitest'

import {
  calcularPrioridadCose,
  etiquetaDeNivel,
  horasDeEspera,
  NIVELES_PRIORIDAD,
} from '../prioridadCose.ts'

const AHORA = new Date('2026-11-20T12:00:00Z')
const haceHoras = (horas: number) =>
  new Date(AHORA.getTime() - horas * 3_600_000).toISOString()

describe('horasDeEspera', () => {
  it('mide horas completas desde la creación', () => {
    expect(horasDeEspera(haceHoras(5), AHORA)).toBe(5)
  })

  it('nunca devuelve valores negativos y tolera fechas inválidas', () => {
    expect(horasDeEspera(null, AHORA)).toBe(0)
    expect(horasDeEspera('no-es-fecha', AHORA)).toBe(0)
    expect(horasDeEspera(new Date(AHORA.getTime() + 3_600_000).toISOString(), AHORA)).toBe(0)
  })
})

describe('calcularPrioridadCose', () => {
  it('deja en nivel bajo una atención recién creada, clasificada y asignada', () => {
    const resultado = calcularPrioridadCose({
      prioridad: '2 normal',
      estado: 'open',
      creado: haceHoras(1),
      propietarioId: 3,
      clasificado: true,
      ahora: AHORA,
    })

    expect(resultado.nivel).toBe('bajo')
    expect(resultado.puntos).toBe(0)
    expect(resultado.maxPuntos).toBe(100)
  })

  it('suma prioridad alta, espera larga, falta de responsable y falta de clasificación', () => {
    const resultado = calcularPrioridadCose({
      prioridad: '3 high',
      estado: 'new',
      creado: haceHoras(50),
      propietarioId: null,
      clasificado: false,
      ahora: AHORA,
    })

    expect(resultado.puntos).toBe(25 + 10 + 35 + 10 + 10)
    expect(resultado.nivel).toBe('critico')
    expect(resultado.razones.map((razon) => razon.texto)).toEqual(
      expect.arrayContaining([
        'Prioridad alta definida en Zammad',
        'Atención nueva sin primer contacto',
        'Sin responsable asignado',
        'Sin clasificación operativa',
      ]),
    )
  })

  it('marca como reincidente al cliente con otras atenciones y lo explica', () => {
    const resultado = calcularPrioridadCose({
      estado: 'open',
      creado: haceHoras(1),
      propietarioId: 3,
      clasificado: true,
      reincidente: true,
      ahora: AHORA,
    })

    expect(resultado.puntos).toBe(10)
    expect(resultado.nivel).toBe('bajo')
    expect(resultado.razones).toContainEqual({
      texto: 'El cliente tiene otras atenciones registradas',
      puntos: 10,
    })
  })

  it('no supera el máximo de 100 puntos', () => {
    const resultado = calcularPrioridadCose({
      prioridad: '3 high',
      estado: 'new',
      creado: haceHoras(200),
      propietarioId: null,
      clasificado: false,
      reincidente: true,
      ahora: AHORA,
    })

    expect(resultado.puntos).toBe(100)
    expect(resultado.nivel).toBe('critico')
  })

  it('no inventa puntaje por SLA: sólo usa datos presentes en el ticket', () => {
    const resultado = calcularPrioridadCose({
      estado: 'open',
      creado: haceHoras(1),
      propietarioId: 3,
      clasificado: true,
      ahora: AHORA,
    })

    expect(resultado.razones.some((razon) => /SLA/i.test(razon.texto))).toBe(false)
  })

  it('traduce cada nivel a una etiqueta legible', () => {
    expect(etiquetaDeNivel('critico')).toBe(NIVELES_PRIORIDAD.critico.etiqueta)
    expect(etiquetaDeNivel('bajo')).toBe('Prioridad normal')
  })
})
