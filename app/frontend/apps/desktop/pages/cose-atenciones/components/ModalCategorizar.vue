<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { CATALOGO_COSE } from '../catalog/catalogo-cose.ts'
import { useAtenciones } from '../composables/useAtenciones.ts'
import { nombreDeSubcategoria } from '../services/atencionesDominio.ts'

type Tienda = ReturnType<typeof useAtenciones>

const props = defineProps<{ at: Tienda; abierto: boolean }>()
const emit = defineEmits<{ cerrar: [] }>()

const categoria = ref('')
const subcategoria = ref('')

const subcategorias = computed(
  () => CATALOGO_COSE.find((c) => c.categoria === categoria.value)?.subcategorias ?? [],
)
const actual = computed(() =>
  nombreDeSubcategoria(
    props.at.ticket.value?.cose_categoria,
    props.at.ticket.value?.categoria_subcategoria,
  ),
)

watch(
  () => props.abierto,
  (abierto) => {
    if (!abierto) return
    categoria.value = props.at.ticket.value?.cose_categoria ?? ''
    subcategoria.value = ''
  },
)

async function guardar() {
  if (await props.at.clasificar(categoria.value, subcategoria.value)) emit('cerrar')
}
</script>

<template>
  <div v-if="abierto" class="cose-modal" role="dialog" aria-modal="true" aria-label="Categorizar atención">
    <div class="cose-modal__caja cose-modal__caja--angosta">
      <header class="cose-modal__head">
        <h3>Categorizar atención</h3>
        <button type="button" class="cose-modal__x" aria-label="Cerrar" @click="emit('cerrar')">×</button>
      </header>

      <div class="cose-modal__cuerpo">
        <p class="cose-at__nota">
          Clasificación vigente:
          <strong>{{ actual ?? 'sin clasificar' }}</strong>
        </p>
        <label for="modal-categoria" class="cose-modal__label">
          Categoría
          <select id="modal-categoria" v-model="categoria" class="cose-at__input" @change="subcategoria = ''">
            <option value="">Seleccione…</option>
            <option v-for="c in CATALOGO_COSE" :key="c.categoria" :value="c.categoria">
              {{ c.categoria }}
            </option>
          </select>
        </label>
        <label for="modal-subcategoria" class="cose-modal__label">
          Subcategoría
          <select
            id="modal-subcategoria"
            v-model="subcategoria"
            class="cose-at__input"
            :disabled="!categoria"
          >
            <option value="">Seleccione…</option>
            <option v-for="s in subcategorias" :key="s.value + s.label" :value="s.label">
              {{ s.label }}
            </option>
          </select>
        </label>
        <p v-if="at.errorOperacion.value" class="cose-at__aviso cose-at__aviso--error">
          {{ at.errorOperacion.value }}
        </p>
      </div>

      <footer class="cose-modal__pie">
        <button type="button" class="cose-at__btn cose-at__btn--sec" @click="emit('cerrar')">
          Cancelar
        </button>
        <button
          type="button"
          class="cose-at__btn cose-at__btn--pri"
          :disabled="at.operando.value || !subcategoria"
          @click="guardar"
        >
          Guardar
        </button>
      </footer>
    </div>
  </div>
</template>
