// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

import { describe, expect, it } from 'vitest'

import { CATALOGO_COSE } from '../catalogo-cose.ts'
import { playbookDe, PLAYBOOKS_COSE, plantillaDe } from '../playbooksCose.ts'

describe('PLAYBOOKS_COSE', () => {
  it('cubre las 13 categorías oficiales del catálogo', () => {
    const categorias = CATALOGO_COSE.map((item) => item.categoria).sort()
    const cubiertas = Object.keys(PLAYBOOKS_COSE).sort()

    expect(cubiertas).toEqual(categorias)
    expect(cubiertas).toHaveLength(13)
  })

  it('cada playbook tiene pasos, verificaciones y plantilla', () => {
    Object.values(PLAYBOOKS_COSE).forEach((playbook) => {
      expect(playbook.pasos.length).toBeGreaterThan(0)
      expect(playbook.verificaciones.length).toBeGreaterThan(0)
      expect(playbook.plantilla.length).toBeGreaterThan(0)
    })
  })
})

describe('playbookDe', () => {
  it('devuelve el playbook de la categoría solicitada', () => {
    expect(playbookDe('RECLAMO').categoria).toBe('RECLAMO')
  })

  it('cae en el playbook genérico cuando no hay categoría o no existe', () => {
    expect(playbookDe(null).categoria).toBe('SIN CATEGORÍA')
    expect(playbookDe('NO EXISTE').categoria).toBe('SIN CATEGORÍA')
  })
})

describe('plantillaDe', () => {
  it('reemplaza cliente y número con datos reales', () => {
    const texto = plantillaDe('FACTURACIÓN ELECTRÓNICA', {
      cliente: 'Ana Torres',
      numero: '31026',
    })

    expect(texto).toContain('Ana Torres')
    expect(texto).toContain('31026')
    expect(texto).toContain('comprobante electrónico')
    expect(texto).not.toContain('{cliente}')
    expect(texto).not.toContain('{numero}')
    expect(texto).not.toContain('{categoria}')
  })

  it('usa valores de respaldo cuando faltan datos', () => {
    const texto = plantillaDe(null, { cliente: '', numero: '' })

    expect(texto).toContain('cliente')
    expect(texto).toContain('—')
    expect(texto).not.toContain('{')
  })
})
