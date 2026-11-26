<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<script setup lang="ts">
import { computed, onMounted } from 'vue'

import { useAtenciones } from '../composables/useAtenciones.ts'
import { formatearFecha, grupoDeEstado } from '../services/atencionesDominio.ts'

type Tienda = ReturnType<typeof useAtenciones>

const props = defineProps<{ at: Tienda }>()
const emit = defineEmits<{ 'abrir-ticket': [id: number] }>()

const ticket = computed(() => props.at.ticket.value)

const resumen = computed(() => {
  const lista = props.at.ticketsCliente.value
  return {
    total: lista.length,
    abiertas: lista.filter((t) => grupoDeEstado(t.state ?? '') !== 'cerrados').length,
    cerradas: lista.filter((t) => grupoDeEstado(t.state ?? '') === 'cerrados').length,
    ultima: lista[0]?.updated_at ?? null,
  }
})

onMounted(() => {
  void props.at.cargarCliente360()
})
</script>

<template>
  <div class="cose-cli">
    <header class="cose-cli__head">
      <span class="cose-cli__avatar">
        {{ (ticket?.customer ?? 'C').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase() }}
      </span>
      <div>
        <p>{{ ticket?.customer ?? 'Cliente' }}</p>
        <span>{{ at.emailCli.value ?? 'Sin correo registrado' }}</span>
      </div>
    </header>

    <div class="cose-cli__kpis">
      <div><strong>{{ resumen.total }}</strong><span>Atenciones</span></div>
      <div><strong>{{ resumen.abiertas }}</strong><span>Abiertas</span></div>
      <div><strong>{{ resumen.cerradas }}</strong><span>Cerradas</span></div>
    </div>

    <dl class="cose-cli__datos">
      <dt>Dominio de negocio vinculado</dt>
      <dd>{{ ticket?.dominio || 'Sin registrar' }}</dd>
      <dt>ID de cliente</dt>
      <dd>#{{ ticket?.customer_id ?? '—' }}</dd>
      <dt>Última interacción</dt>
      <dd>{{ formatearFecha(resumen.ultima) }}</dd>
    </dl>

    <p v-if="at.errorCliente.value" class="cose-at__aviso cose-at__aviso--error">
      {{ at.errorCliente.value }}
    </p>
    <p v-else-if="at.cargandoCliente.value" class="cose-at__vacio">Cargando historial del cliente…</p>

    <h5 class="cose-cli__titulo">Historial de atenciones</h5>
    <p v-if="!at.cargandoCliente.value && !at.ticketsCliente.value.length" class="cose-at__vacio">
      Sin otras atenciones registradas para este cliente.
    </p>
    <ul v-else class="cose-cli__lista">
      <li v-for="caso in at.ticketsCliente.value" :key="caso.id">
        <button type="button" @click="emit('abrir-ticket', caso.id)">
          <span class="cose-cli__caso-top">
            <strong>#{{ caso.number }}</strong>
            <small>{{ formatearFecha(caso.updated_at) }}</small>
          </span>
          <span class="cose-cli__caso-titulo">{{ caso.title }}</span>
          <span class="cose-cli__caso-pie">
            <span class="cose-at__badge" :class="`cose-at__badge--${grupoDeEstado(caso.state ?? '')}`">
              {{ caso.state }}
            </span>
            <span>{{ caso.owner || 'Sin asignar' }}</span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
