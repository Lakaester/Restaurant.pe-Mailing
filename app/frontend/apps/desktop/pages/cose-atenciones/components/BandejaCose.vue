<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<script setup lang="ts">
import { computed } from 'vue'

import { useAtenciones } from '../composables/useAtenciones.ts'
import {
  etiquetaCanal,
  formatearFecha,
  type AtencionFila,
} from '../services/atencionesDominio.ts'
import { calcularPrioridadCose, NIVELES_PRIORIDAD } from '../services/prioridadCose.ts'

type Tienda = ReturnType<typeof useAtenciones>

const props = defineProps<{ at: Tienda }>()
const emit = defineEmits<{ seleccionar: [id: number] }>()

const estados = [
  { valor: 'todos', texto: 'Todas' },
  { valor: 'abiertos', texto: 'Abiertas' },
  { valor: 'pendientes', texto: 'Pendientes' },
  { valor: 'cerrados', texto: 'Cerradas' },
] as const

const canales = [
  { valor: 'todos', texto: 'Todos' },
  { valor: 'email', texto: 'Correo' },
] as const

const conteo = (filtro: (typeof estados)[number]['valor']) =>
  filtro === 'todos' ? props.at.filas.value.length : props.at.conteos.value[filtro]

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .map((parte) => parte[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function hora(fila: AtencionFila) {
  const valor = fila.actualizado
  if (!valor) return ''
  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) return ''
  const minutos = Math.floor((Date.now() - fecha.getTime()) / 60000)
  if (minutos < 1) return 'Ahora'
  if (minutos < 60) return `hace ${minutos} min`
  const hoy = new Date()
  const mismoDia = fecha.toDateString() === hoy.toDateString()
  if (mismoDia) {
    return fecha.toLocaleTimeString('es-PE', {
      timeZone: 'America/Lima',
      hour: '2-digit',
      minute: '2-digit',
    })
  }
  return formatearFecha(valor).slice(0, 5)
}

function prioridadDe(fila: AtencionFila) {
  return calcularPrioridadCose({
    prioridad: fila.prioridad,
    estado: fila.estado,
    creado: fila.creado,
    propietarioId: fila.propietarioId,
    clasificado: Boolean(fila.clasificacion),
  })
}

const sinResultados = computed(
  () => !props.at.filasVisibles.value.length && !props.at.cargandoBandeja.value,
)
</script>

<template>
  <aside class="cose-at__bandeja" aria-label="Bandeja de atenciones">
    <header class="cose-at__b-head">
      <h2>Bandeja</h2>
      <span class="cose-at__b-contador">{{ at.total.value }}</span>
    </header>

    <div class="cose-at__b-filtros">
      <div class="cose-at__b-buscador">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          v-model="at.filtros.texto"
          type="search"
          placeholder="Buscar cliente, asunto o ticket"
          aria-label="Buscar atención"
        />
      </div>

      <div class="cose-at__b-chips" role="group" aria-label="Canal">
        <button
          v-for="canal in canales"
          :key="canal.valor"
          type="button"
          :class="['cose-at__chip', { 'cose-at__chip--on': at.filtros.canal === canal.valor }]"
          @click="at.filtros.canal = canal.valor"
        >
          {{ canal.texto }}
        </button>
      </div>

      <button
        type="button"
        :class="['cose-at__toggle', { 'cose-at__toggle--on': at.filtros.soloMias }]"
        :aria-pressed="at.filtros.soloMias"
        @click="at.filtros.soloMias = !at.filtros.soloMias"
      >
        <span class="cose-at__toggle-caja"><span /></span>
        Solo míos
      </button>

      <div class="cose-at__b-chips" role="group" aria-label="Estado">
        <button
          v-for="estado in estados"
          :key="estado.valor"
          type="button"
          title="Conteo de las atenciones cargadas"
          :class="['cose-at__chip', { 'cose-at__chip--on': at.filtros.estado === estado.valor }]"
          @click="at.filtros.estado = estado.valor"
        >
          {{ estado.texto }} <small>{{ conteo(estado.valor) }}</small>
        </button>
      </div>
    </div>

    <p v-if="at.errorBandeja.value" class="cose-at__aviso cose-at__aviso--error" role="alert">
      {{ at.errorBandeja.value }}
    </p>
    <p v-else-if="at.cargandoBandeja.value && !at.filas.value.length" class="cose-at__vacio">
      Cargando atenciones…
    </p>
    <p v-else-if="sinResultados" class="cose-at__vacio">Sin resultados</p>

    <nav class="cose-at__b-lista" aria-label="Atenciones">
      <button
        v-for="fila in at.filasVisibles.value"
        :key="fila.id"
        type="button"
        :class="[
          'cose-at__card',
          { 'cose-at__card--activa': at.seleccionadoId.value === fila.id },
        ]"
        @click="emit('seleccionar', fila.id)"
      >
        <span class="cose-at__avatar">{{ iniciales(fila.cliente || 'Sin nombre') }}</span>
        <span class="cose-at__card-cuerpo">
          <span class="cose-at__card-fila">
            <span class="cose-at__card-id">#{{ fila.numero }}</span>
            <span class="cose-at__card-hora">{{ hora(fila) }}</span>
          </span>
          <span class="cose-at__card-cliente">{{ fila.cliente || 'Cliente sin nombre' }}</span>
          <span class="cose-at__card-asunto">{{ fila.titulo || 'Sin asunto' }}</span>
          <span class="cose-at__card-pie">
            <span v-if="etiquetaCanal(fila.canal)" class="cose-at__badge cose-at__badge--canal">
              {{ etiquetaCanal(fila.canal) }}
            </span>
            <span v-if="etiquetaCanal(fila.canal)" class="cose-at__punto">·</span>
            <span>{{ fila.estado }}</span>
            <span
              class="cose-at__prio"
              :class="`cose-at__prio--${prioridadDe(fila).nivel}`"
              :title="NIVELES_PRIORIDAD[prioridadDe(fila).nivel].etiqueta"
            />
          </span>
          <span v-if="fila.propietario" class="cose-at__card-resp">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
            {{ fila.propietario }}
          </span>
        </span>
      </button>
    </nav>

    <footer v-if="at.hayMas.value" class="cose-at__b-pie">
      <button
        type="button"
        class="cose-at__btn cose-at__btn--sec"
        :disabled="at.cargandoBandeja.value"
        @click="at.cargarMas()"
      >
        {{ at.cargandoBandeja.value ? 'Cargando…' : 'Cargar más' }}
      </button>
      <span class="cose-at__meta">{{ at.filas.value.length }} de {{ at.total.value }}</span>
    </footer>
  </aside>
</template>
