<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<script setup lang="ts">
import { computed } from 'vue'

import { playbookDe } from '../catalog/playbooksCose.ts'
import { useAtenciones } from '../composables/useAtenciones.ts'
import { dominioNegocioValido } from '../services/atencionesDominio.ts'

type Tienda = ReturnType<typeof useAtenciones>

const props = defineProps<{ at: Tienda }>()

const ticket = computed(() => props.at.ticket.value)
const esFacturacion = computed(() => ticket.value?.cose_categoria === 'FACTURACIÓN ELECTRÓNICA')
const playbook = computed(() => playbookDe(ticket.value?.cose_categoria))

const verificaciones = computed(() => [
  { label: 'Correo del cliente disponible', ok: Boolean(props.at.emailCli.value) },
  { label: 'Dominio de negocio vinculado', ok: Boolean(dominioNegocioValido(ticket.value?.dominio)) },
  { label: 'Atención clasificada', ok: Boolean(ticket.value?.categoria_subcategoria) },
  { label: 'Conversación con al menos un mensaje', ok: props.at.articulos.value.length > 0 },
  {
    label: 'Adjuntos en la conversación',
    ok: props.at.articulos.value.some((a) => (a.attachments?.length ?? 0) > 0),
  },
])
</script>

<template>
  <div class="cose-diag">
    <header class="cose-diag__head">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M4 5h16v14H4z" /><path d="M8 9h8M8 13h5" />
      </svg>
      <div>
        <p>{{ esFacturacion ? 'Diagnóstico de facturación electrónica' : 'Diagnóstico operativo' }}</p>
        <span>Verificaciones sobre datos reales del ticket</span>
      </div>
    </header>

    <div class="cose-diag__estado">
      <strong>Integración FE</strong>
      <span class="cose-at__badge cose-at__badge--pendiente">No conectada</span>
      <p>
        El motor de facturación electrónica (OSE/SUNAT) no está integrado en esta instancia. No se
        muestran estados, códigos ni respuestas simuladas.
      </p>
    </div>

    <h5>Datos del comprobante</h5>
    <dl class="cose-diag__datos">
      <dt>Comprobante</dt>
      <dd>{{ ticket?.title?.match(/\b[FBE]\d{3}-\d+/)?.[0] ?? 'No identificado en el asunto' }}</dd>
      <dt>RUC</dt>
      <dd>{{ ticket?.title?.match(/\b\d{11}\b/)?.[0] ?? 'No identificado en el asunto' }}</dd>
      <dt>Categoría</dt>
      <dd>{{ ticket?.cose_categoria ?? 'Sin clasificar' }}</dd>
    </dl>

    <h5>Verificaciones</h5>
    <ul class="cose-diag__checks">
      <li v-for="item in verificaciones" :key="item.label">
        <span class="cose-diag__punto" :class="{ 'cose-diag__punto--ok': item.ok }" />
        <span :class="{ 'cose-diag__tenue': item.ok }">{{ item.label }}</span>
        <em>{{ item.ok ? 'OK' : 'Pendiente' }}</em>
      </li>
    </ul>

    <h5>Checklist de {{ playbook.categoria.toLowerCase() }}</h5>
    <ul class="cose-diag__checks">
      <li v-for="item in playbook.verificaciones" :key="item">
        <span class="cose-diag__punto" />
        <span>{{ item }}</span>
      </li>
    </ul>
  </div>
</template>
