<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { CATALOGO_COSE } from '../catalog/catalogo-cose.ts'
import { playbookDe } from '../catalog/playbooksCose.ts'
import { useAtenciones } from '../composables/useAtenciones.ts'
import {
  correoSeparado,
  formatearFecha,
  nombreDeSubcategoria,
  nombreVisible,
} from '../services/atencionesDominio.ts'
import { horasDeEspera, NIVELES_PRIORIDAD } from '../services/prioridadCose.ts'
import Cliente360Cose from './Cliente360Cose.vue'
import CopilotoCose from './CopilotoCose.vue'
import DiagnosticoCose from './DiagnosticoCose.vue'

type Tienda = ReturnType<typeof useAtenciones>

const props = defineProps<{ at: Tienda }>()
const emit = defineEmits<{
  plegar: []
  'abrir-ticket': [id: number]
  insertar: [texto: string]
}>()

type Pestana = 'resumen' | 'copiloto' | 'cliente' | 'operacion' | 'historial' | 'diagnostico'

const PESTANAS: Array<{ valor: Pestana; texto: string; icono: string }> = [
  { valor: 'resumen', texto: 'Resumen', icono: 'M4 5h16v14H4z M4 10h16' },
  { valor: 'copiloto', texto: 'Copiloto', icono: 'M12 3v3m0 12v3M3 12h3m12 0h3' },
  { valor: 'cliente', texto: 'Cliente', icono: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-4 3.6-7 8-7s8 3 8 7' },
  { valor: 'operacion', texto: 'Operación', icono: 'M4 7h16M4 12h16M4 17h10' },
  { valor: 'historial', texto: 'Historial', icono: 'M12 8v5l3 2M21 12a9 9 0 1 1-3-6.7' },
  { valor: 'diagnostico', texto: 'Diagnóstico', icono: 'M4 5h16v14H4z M8 9h8M8 13h5' },
]

const pestana = ref<Pestana>('resumen')
const categoriaSel = ref('')
const subcategoriaSel = ref('')
const dominioEditable = ref('')

const ticket = computed(() => props.at.ticket.value)
const clasificacion = computed(() =>
  nombreDeSubcategoria(ticket.value?.cose_categoria, ticket.value?.categoria_subcategoria),
)
const subcategorias = computed(
  () => CATALOGO_COSE.find((c) => c.categoria === categoriaSel.value)?.subcategorias ?? [],
)
const playbook = computed(() => playbookDe(ticket.value?.cose_categoria))
const prioridad = computed(() => props.at.prioridad.value)
const espera = computed(() => horasDeEspera(ticket.value?.created_at))
const adjuntos = computed(() =>
  props.at.articulos.value.reduce((total, a) => total + (a.attachments?.length ?? 0), 0),
)

watch(
  () => ticket.value?.id,
  () => {
    categoriaSel.value = ticket.value?.cose_categoria ?? ''
    subcategoriaSel.value = ''
    dominioEditable.value = ticket.value?.dominio ?? ''
    pestana.value = 'resumen'
  },
  { immediate: true },
)

async function guardarClasificacion() {
  if (await props.at.clasificar(categoriaSel.value, subcategoriaSel.value)) {
    categoriaSel.value = ''
    subcategoriaSel.value = ''
  }
}

async function guardarDominio() {
  if (await props.at.guardarDominio(dominioEditable.value)) {
    dominioEditable.value = ticket.value?.dominio ?? ''
  }
}
</script>

<template>
  <aside class="cose-at__panel" aria-label="Panel operativo">
    <header class="cose-at__p-head">
      <span class="cose-at__p-icono" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 12h4l2-5 4 10 2-5h4" />
        </svg>
      </span>
      <span class="cose-at__p-titulo">Panel Operativo</span>
      <button
        type="button"
        class="cose-at__p-plegar"
        title="Abatir panel operativo"
        aria-label="Abatir panel operativo"
        @click="emit('plegar')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
    </header>

    <div v-if="!ticket" class="cose-at__p-vacio">
      <p>El panel operativo muestra los datos de la atención seleccionada.</p>
    </div>

    <template v-else>
      <div class="cose-at__p-ident">
        <span class="cose-at__p-avatar">
          {{ (ticket.customer ?? 'C').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase() }}
        </span>
        <div class="cose-at__p-ident-txt">
          <p>{{ nombreVisible(ticket.customer, at.emailCli.value) }}</p>
          <span v-if="correoSeparado(ticket.customer, at.emailCli.value)">
            {{ at.emailCli.value }}
          </span>
          <span class="cose-at__p-dominio">{{ ticket.dominio || 'Sin dominio de negocio' }}</span>
        </div>
        <span
          class="cose-at__badge"
          :class="at.emailCli.value ? 'cose-at__badge--abierto' : 'cose-at__badge--pendiente'"
        >
          {{ at.emailCli.value ? 'Identificado' : 'Sin identificar' }}
        </span>
      </div>

      <div class="cose-at__p-clasif">
        <div>
          <span>Categoría</span>
          <strong>{{ ticket.cose_categoria ?? 'Sin clasificar' }}</strong>
        </div>
        <div>
          <span>Subcategoría</span>
          <strong>{{ clasificacion ?? 'Sin clasificar' }}</strong>
        </div>
      </div>

      <nav class="cose-at__p-tabs" role="tablist" aria-label="Información de la atención">
        <button
          v-for="item in PESTANAS"
          :key="item.valor"
          type="button"
          role="tab"
          :aria-selected="pestana === item.valor"
          :class="{ 'cose-at__p-tab--on': pestana === item.valor }"
          @click="pestana = item.valor"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path :d="item.icono" />
          </svg>
          {{ item.texto }}
        </button>
      </nav>

      <div class="cose-at__p-body">
        <template v-if="pestana === 'resumen'">
          <div class="cose-at__kpis">
            <div><strong>{{ at.articulos.value.length }}</strong><span>Mensajes</span></div>
            <div><strong>{{ adjuntos }}</strong><span>Adjuntos</span></div>
            <div><strong>{{ espera }} h</strong><span>Espera</span></div>
            <div>
              <strong>{{ prioridad ? prioridad.puntos : 0 }}</strong><span>Prioridad</span>
            </div>
          </div>

          <section v-if="prioridad" class="cose-at__bloque">
            <h4>Prioridad operativa</h4>
            <span class="cose-at__badge" :class="`cose-at__badge--prio-${prioridad.nivel}`">
              {{ NIVELES_PRIORIDAD[prioridad.nivel].etiqueta }} · {{ prioridad.puntos }}/100
            </span>
            <ul class="cose-at__razones">
              <li v-for="razon in prioridad.razones" :key="razon.texto">
                <span>{{ razon.texto }}</span>
                <em v-if="razon.puntos">+{{ razon.puntos }}</em>
              </li>
            </ul>
          </section>

          <section class="cose-at__bloque">
            <h4>Datos de la atención</h4>
            <dl>
              <dt>Número</dt>
              <dd>#{{ ticket.number }}</dd>
              <dt>Estado</dt>
              <dd>{{ ticket.state ?? '—' }}</dd>
              <dt>Grupo</dt>
              <dd>{{ ticket.group ?? '—' }}</dd>
              <dt>Responsable</dt>
              <dd>{{ ticket.owner || 'Sin asignar' }}</dd>
              <dt>Creada</dt>
              <dd>{{ formatearFecha(ticket.created_at) }}</dd>
              <dt>Actualizada</dt>
              <dd>{{ formatearFecha(ticket.updated_at) }}</dd>
            </dl>
          </section>

          <section class="cose-at__bloque">
            <h4>SLA</h4>
            <p class="cose-at__nota">
              El motor SLA no está conectado a esta vista. No se muestran plazos calculados.
            </p>
          </section>
        </template>

        <CopilotoCose
          v-else-if="pestana === 'copiloto'"
          :at="at"
          @insertar="emit('insertar', $event)"
          @abrir-ticket="emit('abrir-ticket', $event)"
        />

        <Cliente360Cose v-else-if="pestana === 'cliente'" :at="at" @abrir-ticket="emit('abrir-ticket', $event)" />

        <template v-else-if="pestana === 'operacion'">
          <section class="cose-at__bloque">
            <h4>Clasificación operativa</h4>
            <label for="cose-categoria">
              Categoría
              <select id="cose-categoria" v-model="categoriaSel" @change="subcategoriaSel = ''">
                <option value="">Seleccione…</option>
                <option v-for="c in CATALOGO_COSE" :key="c.categoria" :value="c.categoria">
                  {{ c.categoria }}
                </option>
              </select>
            </label>
            <label for="cose-subcategoria">
              Subcategoría
              <select id="cose-subcategoria" v-model="subcategoriaSel" :disabled="!categoriaSel">
                <option value="">Seleccione…</option>
                <option v-for="s in subcategorias" :key="s.value + s.label" :value="s.label">
                  {{ s.label }}
                </option>
              </select>
            </label>
            <button
              type="button"
              class="cose-at__btn cose-at__btn--pri"
              :disabled="at.operando.value || !subcategoriaSel"
              @click="guardarClasificacion"
            >
              Guardar clasificación
            </button>
          </section>

          <section class="cose-at__bloque">
            <h4>Dominio de negocio</h4>
            <label for="cose-dominio">
              Subdominio en restaurant.pe
              <input
                id="cose-dominio"
                v-model="dominioEditable"
                type="text"
                placeholder="demo.restaurant.pe"
              />
            </label>
            <p class="cose-at__nota">
              Se guarda en el ticket para trazabilidad. El dominio desde el que
              escribió el cliente (por ejemplo Gmail) no se usa ni se muestra:
              este vínculo identifica el negocio dentro de restaurant.pe.
            </p>
            <button
              type="button"
              class="cose-at__btn cose-at__btn--sec"
              :disabled="at.operando.value || !dominioEditable.trim()"
              @click="guardarDominio"
            >
              Guardar dominio
            </button>
          </section>

          <section class="cose-at__bloque">
            <h4>Playbook · {{ playbook.categoria }}</h4>
            <ol class="cose-at__pasos">
              <li v-for="paso in playbook.pasos" :key="paso">{{ paso }}</li>
            </ol>
          </section>
        </template>

        <template v-else-if="pestana === 'historial'">
          <section class="cose-at__bloque">
            <h4>Historial de la atención</h4>
            <p v-if="!at.historial.value.length" class="cose-at__vacio">Sin eventos registrados.</p>
            <ul v-else class="cose-at__timeline">
              <li v-for="(evento, i) in at.historial.value" :key="evento.id ?? i">
                <span class="cose-at__hora">{{ formatearFecha(evento.created_at) }}</span>
                <strong>{{ evento.attribute ?? evento.type ?? 'Cambio' }}</strong>
                <span>{{ evento.value_from ?? '—' }} → {{ evento.value_to ?? '—' }}</span>
              </li>
            </ul>
          </section>
        </template>

        <DiagnosticoCose v-else :at="at" />
      </div>
    </template>
  </aside>
</template>
