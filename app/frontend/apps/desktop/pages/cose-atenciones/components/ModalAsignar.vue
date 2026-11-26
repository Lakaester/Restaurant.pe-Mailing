<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useAtenciones } from '../composables/useAtenciones.ts'

type Tienda = ReturnType<typeof useAtenciones>

const props = defineProps<{ at: Tienda; abierto: boolean }>()
const emit = defineEmits<{ cerrar: []; asignar: [id: number] }>()

const busqueda = ref('')
const yoId = computed(() => props.at.yo.value?.id ?? null)

function nombreDe(agente: { label?: string; firstname?: string; lastname?: string; email?: string }) {
  if (agente.label) return agente.label
  return [agente.firstname, agente.lastname].filter(Boolean).join(' ') || agente.email || 'Agente'
}

function iniciales(nombre: string) {
  return nombre.split(/\s+/).filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase()
}

const agentes = computed(() => {
  const texto = busqueda.value.trim().toLowerCase()
  return props.at.agentes.value.filter((agente) => {
    if (!texto) return true
    return nombreDe(agente).toLowerCase().includes(texto)
  })
})

watch(
  () => props.abierto,
  (abierto) => {
    if (!abierto) return
    busqueda.value = ''
    void props.at.cargarAgentes()
  },
)
</script>

<template>
  <div v-if="abierto" class="cose-modal" role="dialog" aria-modal="true" aria-label="Asignar atención">
    <div class="cose-modal__caja">
      <header class="cose-modal__head">
        <h3>Asignar atención</h3>
        <button type="button" class="cose-modal__x" aria-label="Cerrar" @click="emit('cerrar')">×</button>
      </header>

      <div class="cose-modal__cuerpo">
        <input
          v-model="busqueda"
          type="search"
          placeholder="Buscar agente…"
          aria-label="Buscar agente"
          class="cose-at__input"
        />

        <button
          v-if="yoId"
          type="button"
          class="cose-modal__agente cose-modal__agente--yo"
          @click="emit('asignar', yoId)"
        >
          <span class="cose-at__avatar">YO</span>
          <span>Asignarme a mí</span>
        </button>

        <p v-if="at.cargandoAgentes.value" class="cose-at__vacio">Cargando agentes…</p>
        <p v-else-if="!agentes.length" class="cose-at__vacio">Sin agentes disponibles.</p>

        <ul v-else class="cose-modal__lista">
          <li v-for="agente in agentes" :key="agente.id">
            <button type="button" class="cose-modal__agente" @click="emit('asignar', agente.id)">
              <span class="cose-at__avatar">{{ iniciales(nombreDe(agente)) }}</span>
              <span>
                <strong>{{ nombreDe(agente) }}</strong>
                <small>{{ agente.email }}</small>
              </span>
            </button>
          </li>
        </ul>
      </div>

      <footer class="cose-modal__pie">
        <button type="button" class="cose-at__btn cose-at__btn--sec" @click="emit('cerrar')">Cancelar</button>
      </footer>
    </div>
  </div>
</template>
