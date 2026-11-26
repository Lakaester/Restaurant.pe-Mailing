<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<!--
  C.O.S.E. — Atenciones.
  Tres zonas: bandeja, conversación y panel operativo. Los datos y las acciones
  van a la API REST de Zammad; la interfaz no confirma una operación hasta que
  Zammad responde. El envío de correo está tras una barrera explícita.
-->

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

import '../styles/atenciones-cose.css'
import BandejaCose from '../components/BandejaCose.vue'
import ConversacionCose from '../components/ConversacionCose.vue'
import ModalAsignar from '../components/ModalAsignar.vue'
import ModalCategorizar from '../components/ModalCategorizar.vue'
import PanelCose from '../components/PanelCose.vue'
import { useAtenciones } from '../composables/useAtenciones.ts'
import { adjuntosParaApi, type AdjuntoPreparado } from '../services/adjuntosCose.ts'
import { VARIABLE_ENVIO } from '../services/politicaEnvio.ts'

const props = defineProps<{ ticketId?: string }>()
const router = useRouter()

const valorEnvio =
  (import.meta.env.VITE_COSE_ENVIO_CORREO as string | undefined) ??
  (import.meta.env as unknown as Record<string, string | undefined>)[VARIABLE_ENVIO]

const at = useAtenciones(valorEnvio)

const modo = ref<'respuesta' | 'nota'>('nota')
const texto = ref('')
const copia = ref<string[]>([])
const adjuntos = ref<AdjuntoPreparado[]>([])
const panelPlegado = ref(false)
const modalAsignar = ref(false)
const modalCategorizar = ref(false)

function abrir(id: number) {
  router.replace({ name: 'CoseAtenciones', params: { ticketId: String(id) } })
  void at.seleccionar(id)
}

async function enviar() {
  const salida = adjuntosParaApi(adjuntos.value)
  const ok =
    modo.value === 'respuesta'
      ? await at.responder(texto.value, { copia: copia.value, adjuntos: salida })
      : await at.agregarNota(texto.value, salida)
  if (!ok) return
  texto.value = ''
  adjuntos.value = []
  if (modo.value === 'respuesta') copia.value = []
}

function insertar(plantilla: string) {
  texto.value = plantilla
  modo.value = at.envio.value === 'habilitado' ? 'respuesta' : 'nota'
}

async function asignarA(id: number) {
  if (await at.asignarA(id)) modalAsignar.value = false
}

async function resolver() {
  if (!window.confirm('¿Marcar esta atención como resuelta?')) return
  await at.resolver()
}

async function reabrir() {
  await at.reabrir()
}

onMounted(async () => {
  await at.cargarBandeja()
  if (props.ticketId) void at.seleccionar(Number(props.ticketId))
})

watch(
  () => props.ticketId,
  (nuevo) => {
    const id = nuevo ? Number(nuevo) : null
    if (id !== at.seleccionadoId.value) void at.seleccionar(id)
  },
)

// El borrador pertenece al ticket abierto: al cambiar de atención no debe
// viajar ni el texto, ni las copias, ni los adjuntos.
watch(
  () => at.seleccionadoId.value,
  () => {
    texto.value = ''
    copia.value = []
    adjuntos.value = []
  },
)
</script>

<template>
  <div class="cose-at" :class="{ 'cose-at--plegado': panelPlegado }">
    <BandejaCose :at="at" @seleccionar="abrir" />

    <ConversacionCose
      v-model:modo="modo"
      v-model:texto="texto"
      v-model:copia="copia"
      v-model:adjuntos="adjuntos"
      :at="at"
      @enviar="enviar"
      @asignar="modalAsignar = true"
      @categorizar="modalCategorizar = true"
      @reabrir="reabrir"
      @resolver="resolver"
    />

    <PanelCose
      v-if="!panelPlegado"
      :at="at"
      @plegar="panelPlegado = true"
      @insertar="insertar"
      @abrir-ticket="abrir"
    />

    <aside v-else class="cose-at__rail" aria-label="Panel operativo plegado">
      <button
        type="button"
        class="cose-at__rail-btn"
        title="Expandir panel operativo"
        aria-label="Expandir panel operativo"
        @click="panelPlegado = false"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m15 6-6 6 6 6" />
        </svg>
      </button>
      <span class="cose-at__rail-icono" title="Resumen">▤</span>
      <span class="cose-at__rail-icono" title="Copiloto">✦</span>
      <span class="cose-at__rail-icono" title="Cliente">◍</span>
      <span class="cose-at__rail-icono" title="Historial">↻</span>
    </aside>

    <ModalAsignar
      :at="at"
      :abierto="modalAsignar"
      @cerrar="modalAsignar = false"
      @asignar="asignarA"
    />

    <ModalCategorizar :at="at" :abierto="modalCategorizar" @cerrar="modalCategorizar = false" />
  </div>
</template>
