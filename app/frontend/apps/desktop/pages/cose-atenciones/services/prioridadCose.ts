// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

/* eslint-disable zammad/zammad-detect-translatable-string --
   C.O.S.E. es una interfaz solo en español. Ver docs/decisiones.md (D-010). */

/**
 * Prioridad operativa de C.O.S.E. calculada con datos reales del ticket.
 * No inventa SLA: si el motor SLA no está conectado, no suma ni muestra plazos.
 * Cada punto se acompaña de su razón para que el agente pueda auditarlo.
 */

export type NivelPrioridadCose = 'critico' | 'alto' | 'medio' | 'bajo'

export interface EntradaPrioridadCose {
  /** Nombre o etiqueta de la prioridad nativa de Zammad ("3 high", …). */
  prioridad?: string | null
  estado: string
  /** Fecha de creación; sirve para medir la espera real del cliente. */
  creado?: string | null
  propietarioId?: number | null
  clasificado: boolean
  /** El cliente tiene otras atenciones registradas. */
  reincidente?: boolean
  /** Fecha de referencia para las pruebas; por defecto, ahora. */
  ahora?: Date
}

export interface RazonPrioridad {
  texto: string
  puntos: number
}

export interface PrioridadCose {
  puntos: number
  maxPuntos: number
  nivel: NivelPrioridadCose
  razones: RazonPrioridad[]
}

const ETIQUETAS: Record<NivelPrioridadCose, string> = {
  critico: 'Atención crítica',
  alto: 'Prioridad alta',
  medio: 'Prioridad media',
  bajo: 'Prioridad normal',
}

export const NIVELES_PRIORIDAD: Record<
  NivelPrioridadCose,
  { etiqueta: string; clase: string }
> = {
  critico: { etiqueta: ETIQUETAS.critico, clase: 'critico' },
  alto: { etiqueta: ETIQUETAS.alto, clase: 'alto' },
  medio: { etiqueta: ETIQUETAS.medio, clase: 'medio' },
  bajo: { etiqueta: ETIQUETAS.bajo, clase: 'bajo' },
}

function normalizar(valor: string | null | undefined): string {
  return (valor ?? '').trim().toLowerCase()
}

/** Horas completas de espera desde la creación del ticket. */
export function horasDeEspera(creado: string | null | undefined, ahora = new Date()): number {
  if (!creado) return 0
  const fecha = new Date(creado)
  if (Number.isNaN(fecha.getTime())) return 0
  return Math.max(0, Math.floor((ahora.getTime() - fecha.getTime()) / 3_600_000))
}

export function calcularPrioridadCose(entrada: EntradaPrioridadCose): PrioridadCose {
  let puntos = 0
  const razones: RazonPrioridad[] = []

  const prioridad = normalizar(entrada.prioridad)
  if (prioridad.includes('high') || prioridad.includes('alta')) {
    puntos += 25
    razones.push({ texto: 'Prioridad alta definida en Zammad', puntos: 25 })
  } else if (prioridad.includes('low') || prioridad.includes('baja')) {
    razones.push({ texto: 'Prioridad baja definida en Zammad', puntos: 0 })
  }

  const estado = normalizar(entrada.estado)
  if (estado === 'new') {
    puntos += 10
    razones.push({ texto: 'Atención nueva sin primer contacto', puntos: 10 })
  }

  const horas = horasDeEspera(entrada.creado, entrada.ahora)
  if (horas >= 48) {
    puntos += 35
    razones.push({ texto: `Espera de ${horas} h desde la creación`, puntos: 35 })
  } else if (horas >= 24) {
    puntos += 25
    razones.push({ texto: `Espera de ${horas} h desde la creación`, puntos: 25 })
  } else if (horas >= 8) {
    puntos += 15
    razones.push({ texto: `Espera de ${horas} h desde la creación`, puntos: 15 })
  } else if (horas >= 2) {
    puntos += 5
    razones.push({ texto: `Espera de ${horas} h desde la creación`, puntos: 5 })
  }

  if (!entrada.propietarioId) {
    puntos += 10
    razones.push({ texto: 'Sin responsable asignado', puntos: 10 })
  }

  if (!entrada.clasificado) {
    puntos += 10
    razones.push({ texto: 'Sin clasificación operativa', puntos: 10 })
  }

  if (entrada.reincidente) {
    puntos += 10
    razones.push({ texto: 'El cliente tiene otras atenciones registradas', puntos: 10 })
  }

  const total = Math.min(puntos, 100)
  const nivel: NivelPrioridadCose =
    total >= 70 ? 'critico' : total >= 45 ? 'alto' : total >= 20 ? 'medio' : 'bajo'

  return { puntos: total, maxPuntos: 100, nivel, razones }
}

export function etiquetaDeNivel(nivel: NivelPrioridadCose): string {
  return ETIQUETAS[nivel]
}
