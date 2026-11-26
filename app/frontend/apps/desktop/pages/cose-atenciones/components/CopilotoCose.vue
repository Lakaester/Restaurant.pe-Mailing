<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<script setup lang="ts">
import { computed, onMounted } from 'vue'

import { playbookDe, plantillaDe } from '../catalog/playbooksCose.ts'
import { useAtenciones } from '../composables/useAtenciones.ts'
import { dominioNegocioValido, formatearFecha, nombreDeSubcategoria } from '../services/atencionesDominio.ts'
import { horasDeEspera, NIVELES_PRIORIDAD } from '../services/prioridadCose.ts'

type Tienda = ReturnType<typeof useAtenciones>

const props = defineProps<{ at: Tienda }>()
const emit = defineEmits<{ insertar: [texto: string]; 'abrir-ticket': [id: number] }>()

const ticket = computed(() => props.at.ticket.value)
const categoria = computed(() => ticket.value?.cose_categoria ?? null)
const subcategoria = computed(() =>
  nombreDeSubcategoria(categoria.value, ticket.value?.categoria_subcategoria),
)
const playbook = computed(() => playbookDe(categoria.value))
const espera = computed(() => horasDeEspera(ticket.value?.created_at))
const prioridad = computed(() => props.at.prioridad.value)

const sugerida = computed(() =>
  plantillaDe(categoria.value, {
    cliente: ticket.value?.customer ?? 'cliente',
    numero: ticket.value?.number ?? '—',
  }),
)

const faltantes = computed(() => [
  { label: 'Correo del cliente', presente: Boolean(props.at.emailCli.value) },
  { label: 'Dominio del negocio vinculado', presente: Boolean(dominioNegocioValido(ticket.value?.dominio)) },
  { label: 'Clasificación operativa', presente: Boolean(ticket.value?.categoria_subcategoria) },
  { label: 'Responsable asignado', presente: Boolean(ticket.value?.owner_id) },
  { label: 'Primer contacto registrado', presente: props.at.articulos.value.length > 0 },
])

const preparacion = computed(() => {
  const total = faltantes.value.length
  const listos = faltantes.value.filter((item) => item.presente).length
  return Math.round((listos / total) * 100)
})

const alertas = computed(() => {
  const lista: Array<{ tipo: 'alta' | 'media' | 'info'; texto: string }> = []
  if (!ticket.value?.owner_id) lista.push({ tipo: 'alta', texto: 'La atención no tiene responsable.' })
  if (!ticket.value?.categoria_subcategoria) {
    lista.push({ tipo: 'media', texto: 'Falta clasificar la atención con el catálogo oficial.' })
  }
  if (espera.value >= 24) {
    lista.push({ tipo: 'media', texto: `El cliente espera desde hace ${espera.value} h.` })
  }
  if (prioridad.value?.nivel === 'critico') {
    lista.push({ tipo: 'alta', texto: 'La prioridad operativa es crítica.' })
  }
  if (!lista.length) lista.push({ tipo: 'info', texto: 'Sin alertas operativas.' })
  return lista
})

const antesDeCerrar = computed(() => [
  { label: 'Atención clasificada', ok: Boolean(ticket.value?.categoria_subcategoria) },
  { label: 'Responsable asignado', ok: Boolean(ticket.value?.owner_id) },
  { label: 'Dominio del cliente registrado', ok: Boolean(ticket.value?.dominio) },
  { label: 'Respuesta o nota registrada', ok: props.at.articulos.value.some((a) => a.sender === 'Agent') },
])

const similares = computed(() =>
  props.at.ticketsCliente.value.filter((t) => t.id !== ticket.value?.id).slice(0, 4),
)

const macros = computed(() => [
  'Solicitar al cliente el número de comprobante y una captura del error.',
  'Confirmar sede, fecha y usuario afectado antes de escalar.',
  'Registrar en nota interna el resultado de la verificación.',
])

onMounted(() => {
  void props.at.cargarCliente360()
})
</script>

<template>
  <div class="cose-cop">
    <header class="cose-cop__head">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1M7.7 16.3l-2.1 2.1" />
      </svg>
      <div>
        <p>Copiloto C.O.S.E.</p>
        <span>Asistente por reglas del catálogo · sin datos simulados</span>
      </div>
    </header>

    <section class="cose-cop__sec">
      <h5>Resumen del caso</h5>
      <dl>
        <dt>Categoría</dt>
        <dd>{{ categoria ?? 'Sin clasificar' }}</dd>
        <dt>Subcategoría</dt>
        <dd>{{ subcategoria ?? 'Sin clasificar' }}</dd>
        <dt>Preparación del caso</dt>
        <dd>
          <span class="cose-cop__medidor" :class="preparacion >= 80 ? 'ok' : preparacion >= 50 ? 'medio' : 'bajo'">
            {{ preparacion }}%
          </span>
          de los datos necesarios
        </dd>
        <dt>Espera del cliente</dt>
        <dd>{{ espera }} h</dd>
        <dt>Prioridad operativa</dt>
        <dd>{{ prioridad ? NIVELES_PRIORIDAD[prioridad.nivel].etiqueta : '—' }}</dd>
      </dl>
    </section>

    <section class="cose-cop__sec">
      <h5>Qué debo hacer</h5>
      <ol class="cose-cop__pasos">
        <li v-for="(paso, i) in playbook.pasos" :key="paso">
          <span>{{ i + 1 }}</span>{{ paso }}
        </li>
      </ol>
    </section>

    <section class="cose-cop__sec">
      <h5>Información faltante</h5>
      <ul class="cose-cop__checks">
        <li v-for="item in faltantes" :key="item.label">
          <span class="cose-cop__check" :class="{ 'cose-cop__check--ok': item.presente }" />
          <span :class="{ 'cose-cop__tenue': item.presente }">{{ item.label }}</span>
          <em v-if="!item.presente">Falta</em>
        </li>
      </ul>
    </section>

    <section class="cose-cop__sec">
      <h5>Respuesta sugerida</h5>
      <pre class="cose-cop__plantilla">{{ sugerida }}</pre>
      <div class="cose-cop__acciones">
        <button type="button" class="cose-at__btn cose-at__btn--sec" @click="emit('insertar', sugerida)">
          Insertar en la respuesta
        </button>
      </div>
    </section>

    <section class="cose-cop__sec">
      <h5>Verificaciones de la categoría</h5>
      <ul class="cose-cop__checks">
        <li v-for="item in playbook.verificaciones" :key="item">
          <span class="cose-cop__check" />
          <span>{{ item }}</span>
        </li>
      </ul>
    </section>

    <section class="cose-cop__sec">
      <h5>Macros recomendadas</h5>
      <ul class="cose-cop__macros">
        <li v-for="macro in macros" :key="macro">
          <button type="button" @click="emit('insertar', macro)">{{ macro }}</button>
        </li>
      </ul>
    </section>

    <section class="cose-cop__sec">
      <h5>Casos similares del cliente</h5>
      <p v-if="!similares.length" class="cose-at__vacio">
        {{ props.at.cargandoCliente.value ? 'Buscando…' : 'Sin otras atenciones registradas.' }}
      </p>
      <ul v-else class="cose-cop__similares">
        <li v-for="caso in similares" :key="caso.id">
          <button type="button" @click="emit('abrir-ticket', caso.id)">
            <strong>#{{ caso.number }}</strong>
            <span>{{ caso.title }}</span>
            <small>{{ formatearFecha(caso.updated_at) }}</small>
          </button>
        </li>
      </ul>
    </section>

    <section class="cose-cop__sec">
      <h5>Alertas</h5>
      <ul class="cose-cop__alertas">
        <li v-for="alerta in alertas" :key="alerta.texto" :class="`cose-cop__alerta--${alerta.tipo}`">
          {{ alerta.texto }}
        </li>
      </ul>
    </section>

    <section class="cose-cop__sec">
      <h5>Antes de cerrar</h5>
      <ul class="cose-cop__checks">
        <li v-for="item in antesDeCerrar" :key="item.label">
          <span class="cose-cop__check" :class="{ 'cose-cop__check--ok': item.ok }" />
          <span :class="{ 'cose-cop__tenue': item.ok }">{{ item.label }}</span>
          <em v-if="!item.ok">Pendiente</em>
        </li>
      </ul>
    </section>
  </div>
</template>
