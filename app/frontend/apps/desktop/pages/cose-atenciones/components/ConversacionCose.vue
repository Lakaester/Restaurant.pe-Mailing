<!-- Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/ -->

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import { useAtenciones } from '../composables/useAtenciones.ts'
import {
  correoSeparado,
  etiquetaCanal,
  formatearFecha,
  htmlSeguro,
  nombreVisible,
  normalizarCorreo,
  textoDeCuerpo,
} from '../services/atencionesDominio.ts'
import {
  esImagenAdjunto,
  formatearBytes,
  MAX_ADJUNTOS,
  prepararAdjunto,
  validarAdjunto,
  type AdjuntoPreparado,
} from '../services/adjuntosCose.ts'
import { NIVELES_PRIORIDAD } from '../services/prioridadCose.ts'

type Tienda = ReturnType<typeof useAtenciones>

const props = defineProps<{
  at: Tienda
  modo: 'respuesta' | 'nota'
  texto: string
  copia: string[]
  adjuntos: AdjuntoPreparado[]
}>()

const emit = defineEmits<{
  'update:modo': [valor: 'respuesta' | 'nota']
  'update:texto': [valor: string]
  'update:copia': [valor: string[]]
  'update:adjuntos': [valor: AdjuntoPreparado[]]
  enviar: []
  asignar: []
  categorizar: []
  reabrir: []
  resolver: []
}>()

const hilo = ref<HTMLElement | null>(null)
const selectorArchivos = ref<HTMLInputElement | null>(null)
const campoCopia = ref<HTMLInputElement | null>(null)
const campoDominio = ref<HTMLInputElement | null>(null)

const borradorCopia = ref('')
const agregandoCopia = ref(false)
const errorCopia = ref<string | null>(null)
const errorAdjunto = ref<string | null>(null)
const editandoDominio = ref(false)
const dominioBorrador = ref('')
const mostrarGuiaCierre = ref(false)

const guiaVisible = computed(
  () => mostrarGuiaCierre.value && props.at.faltantesCierre.value.length > 0,
)

const ETIQUETAS_FALTANTE: Record<'clasificacion' | 'dominio', string> = {
  clasificacion: 'Clasificar la atención (botón «Categorizar»)',
  dominio: 'Vincular el dominio de negocio (subdominio de restaurant.pe)',
}

const badgeEstado = computed(() => {
  const grupo = props.at.ticket.value?.state ? props.at.ticket.value.state.toLowerCase() : ''
  if (grupo === 'closed' || grupo === 'merged' || grupo === 'removed') return 'cerrado'
  if (grupo.startsWith('pending')) return 'pendiente'
  if (grupo === 'new') return 'nuevo'
  return 'abierto'
})

const prioridadNivel = computed(() => props.at.prioridad.value?.nivel ?? 'bajo')

/** Canal real del ticket: nunca se asume «Correo». */
const canal = computed(() => etiquetaCanal(props.at.ticket.value?.create_article_type))

/** Identidad sin duplicar: si el cliente se llama como su correo, se muestra una vez. */
const nombreCliente = computed(() =>
  nombreVisible(props.at.ticket.value?.customer, props.at.emailCli.value),
)
const correoCliente = computed(() =>
  correoSeparado(props.at.ticket.value?.customer, props.at.emailCli.value),
)
const dominioMostrado = computed(() => props.at.ticket.value?.dominio || '')

function claseMensaje(articulo: { sender?: string; internal: boolean }) {
  if (articulo.internal) return 'nota'
  const emisor = (articulo.sender ?? '').toLowerCase()
  if (emisor === 'agent') return 'agente'
  if (emisor === 'system') return 'sistema'
  return 'cliente'
}

function autor(articulo: { sender?: string; from?: string | null; internal: boolean }) {
  if (articulo.internal) return 'Nota interna'
  if (articulo.sender === 'Agent') return 'Asesor'
  if (articulo.sender === 'System') return 'Sistema'
  return articulo.from || 'Cliente'
}

function adjuntosDe(articulo: {
  id: number
  attachments?: Array<number | { id: number; filename?: string }>
}) {
  return (articulo.attachments ?? []).map((adj) => {
    const id = typeof adj === 'number' ? adj : adj.id
    const nombre =
      typeof adj === 'number' ? `Adjunto #${adj}` : adj.filename || `Adjunto #${adj.id}`
    return {
      id,
      nombre,
      esImagen: esImagenAdjunto(nombre),
      url: `/api/v1/ticket_attachment/${props.at.ticket.value?.id}/${articulo.id}/${id}`,
    }
  })
}

/** Los mensajes HTML se muestran renderizados salvo que se pida ver el texto. */
const verTexto = ref<Set<number>>(new Set())

function esHtml(articulo: { id: number; content_type?: string }): boolean {
  return (articulo.content_type ?? '').toLowerCase() === 'text/html'
}

function cuerpoTexto(articulo: {
  id: number
  body?: string
  content_type?: string
}): string {
  return textoDeCuerpo(articulo.body ?? '', articulo.content_type)
}

function cuerpoHtml(articulo: {
  id: number
  body?: string
  content_type?: string
}): string {
  return htmlSeguro(articulo.body ?? '', articulo.content_type)
}

function alternarVista(id: number) {
  const siguiente = new Set(verTexto.value)
  if (siguiente.has(id)) siguiente.delete(id)
  else siguiente.add(id)
  verTexto.value = siguiente
}

const puedeEnviar = computed(
  () =>
    Boolean(props.texto.trim()) &&
    !props.at.operando.value &&
    Boolean(props.at.ticket.value) &&
    // Solo el correo se bloquea al cerrar: la nota interna sigue disponible.
    (props.modo === 'nota' ||
      (!props.at.ticketCerrado.value &&
        props.at.envio.value === 'habilitado' &&
        Boolean(props.at.emailCli.value))),
)

/** Resolver sigue activo: si falta algo, bloquea y muestra la guía. */
function intentarResolver() {
  if (props.at.faltantesCierre.value.length) {
    mostrarGuiaCierre.value = true
    return
  }
  mostrarGuiaCierre.value = false
  emit('resolver')
}

/* ---------- destinatarios en copia ---------- */

function quitarCopia(correo: string) {
  emit(
    'update:copia',
    props.copia.filter((actual) => actual !== correo),
  )
}

function abrirCopia() {
  errorCopia.value = null
  agregandoCopia.value = true
  void nextTick(() => campoCopia.value?.focus())
}

function cancelarCopia() {
  agregandoCopia.value = false
  borradorCopia.value = ''
  errorCopia.value = null
}

function confirmarCopia() {
  if (!agregandoCopia.value) return
  const escrito = borradorCopia.value.trim()
  if (!escrito) {
    cancelarCopia()
    return
  }
  const correo = normalizarCorreo(escrito)
  if (!correo) {
    errorCopia.value = 'Correo no válido. Ejemplo: nombre@dominio.com'
    return
  }
  if (correo === (props.at.emailCli.value ?? '').trim().toLowerCase()) {
    errorCopia.value = 'Esa dirección ya es el destinatario principal.'
    return
  }
  if (props.copia.includes(correo)) {
    errorCopia.value = 'Esa dirección ya está en copia.'
    return
  }
  if (props.copia.length >= 10) {
    errorCopia.value = 'Máximo 10 direcciones en copia.'
    return
  }
  emit('update:copia', [...props.copia, correo])
  cancelarCopia()
}

/* ---------- adjuntos ---------- */

function abrirSelector() {
  errorAdjunto.value = null
  selectorArchivos.value?.click()
}

async function alSeleccionar(evento: Event) {
  const entrada = evento.target as HTMLInputElement
  const archivos = Array.from(entrada.files ?? [])
  entrada.value = ''
  if (!archivos.length) return

  errorAdjunto.value = null
  const nuevos = [...props.adjuntos]
  const disponibles = MAX_ADJUNTOS - nuevos.length
  const aceptados: File[] = []

  for (const archivo of archivos) {
    if (aceptados.length >= disponibles) {
      errorAdjunto.value = `Máximo ${MAX_ADJUNTOS} adjuntos por mensaje.`
      break
    }
    const problema = validarAdjunto(archivo)
    if (problema) {
      errorAdjunto.value = problema
      continue
    }
    aceptados.push(archivo)
  }

  const resultados = await Promise.allSettled(aceptados.map((archivo) => prepararAdjunto(archivo)))
  const fallidos = resultados.filter(
    (resultado): resultado is PromiseRejectedResult => resultado.status === 'rejected',
  )
  if (fallidos.length) {
    const motivo = fallidos[0].reason
    errorAdjunto.value =
      motivo instanceof Error ? motivo.message : 'No se pudo leer uno de los archivos.'
  }
  resultados.forEach((resultado) => {
    if (resultado.status === 'fulfilled') nuevos.push(resultado.value)
  })
  emit('update:adjuntos', nuevos)
}

function quitarAdjunto(id: string) {
  emit(
    'update:adjuntos',
    props.adjuntos.filter((adjunto) => adjunto.id !== id),
  )
}

/* ---------- dominio manual ---------- */

function abrirDominio() {
  dominioBorrador.value = dominioMostrado.value
  editandoDominio.value = true
  void nextTick(() => campoDominio.value?.focus())
}

function cancelarDominio() {
  editandoDominio.value = false
  dominioBorrador.value = ''
}

async function guardarDominio() {
  if (await props.at.guardarDominio(dominioBorrador.value)) cancelarDominio()
}

watch(
  () => props.at.ticket.value?.id,
  () => {
    cancelarDominio()
    cancelarCopia()
    errorAdjunto.value = null
    mostrarGuiaCierre.value = false
    verTexto.value = new Set()
  },
)

watch(
  () => props.at.ticketCerrado.value,
  (cerrado) => {
    if (cerrado) mostrarGuiaCierre.value = false
  },
)

watch(
  () => props.at.articulos.value.length,
  async () => {
    await nextTick()
    if (hilo.value) hilo.value.scrollTop = hilo.value.scrollHeight
  },
)
</script>

<template>
  <section class="cose-at__centro" aria-label="Conversación">
    <div v-if="!at.seleccionadoId.value" class="cose-at__centro-vacio">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-4-.9L3 21l1.9-4.6A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z" />
      </svg>
      <p>Seleccione una conversación para empezar</p>
    </div>

    <template v-else>
      <header class="cose-at__c-head">
        <div class="cose-at__c-badges">
          <span class="cose-at__badge" :class="`cose-at__badge--${badgeEstado}`">
            {{ at.ticket.value?.state ?? '—' }}
          </span>
          <span class="cose-at__badge" :class="`cose-at__badge--prio-${prioridadNivel}`">
            {{ NIVELES_PRIORIDAD[prioridadNivel].etiqueta }}
          </span>
          <span v-if="canal" class="cose-at__badge cose-at__badge--canal">{{ canal }}</span>
          <span class="cose-at__c-numero">#{{ at.ticket.value?.number ?? '…' }}</span>
        </div>
        <h2 class="cose-at__c-asunto">{{ at.ticket.value?.title ?? 'Cargando…' }}</h2>
        <div class="cose-at__c-cliente">
          <strong>{{ nombreCliente }}</strong>
          <span v-if="correoCliente">· {{ correoCliente }}</span>

          <span class="cose-at__c-dominio">
            <template v-if="editandoDominio">
              <input
                ref="campoDominio"
                v-model="dominioBorrador"
                class="cose-at__c-dominio-input"
                type="text"
                placeholder="demo.restaurant.pe"
                aria-label="Dominio de negocio del cliente"
                @keydown.enter.prevent="guardarDominio"
                @keydown.esc.prevent="cancelarDominio"
              />
              <button
                type="button"
                class="cose-at__c-dominio-accion"
                :disabled="at.operando.value"
                @click="guardarDominio"
              >
                Guardar
              </button>
              <button type="button" class="cose-at__c-dominio-accion" @click="cancelarDominio">
                Cancelar
              </button>
            </template>
            <button
              v-else
              type="button"
              class="cose-at__c-dominio-chip"
              title="Dominio de negocio — clic para editarlo"
              @click="abrirDominio"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
              </svg>
              {{ dominioMostrado || 'Sin dominio' }}
            </button>
          </span>
        </div>
      </header>

      <p v-if="at.errorDetalle.value" class="cose-at__aviso cose-at__aviso--error" role="alert">
        {{ at.errorDetalle.value }}
      </p>

      <div ref="hilo" class="cose-at__hilo">
        <p v-if="at.cargandoDetalle.value && !at.articulos.value.length" class="cose-at__vacio">
          Cargando conversación…
        </p>
        <p v-else-if="!at.articulos.value.length" class="cose-at__vacio">
          Sin mensajes en esta atención
        </p>

        <article
          v-for="articulo in at.articulos.value"
          :key="articulo.id"
          class="cose-at__msg"
          :class="`cose-at__msg--${claseMensaje(articulo)}`"
        >
          <span class="cose-at__msg-avatar" aria-hidden="true">
            {{ claseMensaje(articulo) === 'agente' ? 'A' : claseMensaje(articulo) === 'sistema' ? 'i' : 'C' }}
          </span>
          <div class="cose-at__burbuja">
            <header class="cose-at__msg-head">
              <strong>{{ autor(articulo) }}</strong>
              <button
                v-if="esHtml(articulo)"
                type="button"
                class="cose-at__msg-toggle"
                :title="verTexto.has(articulo.id) ? 'Mostrar el correo con su formato' : 'Mostrar solo el texto'"
                @click="alternarVista(articulo.id)"
              >
                {{ verTexto.has(articulo.id) ? 'Ver HTML' : 'Ver texto' }}
              </button>
              <span class="cose-at__msg-hora">{{ formatearFecha(articulo.created_at) }}</span>
            </header>
            <div
              v-if="esHtml(articulo) && !verTexto.has(articulo.id)"
              class="cose-at__msg-cuerpo cose-at__msg-html"
              v-html="cuerpoHtml(articulo)"
            />
            <p v-else class="cose-at__msg-cuerpo">{{ cuerpoTexto(articulo) }}</p>
            <div
              v-if="adjuntosDe(articulo).some((adj) => adj.esImagen)"
              class="cose-at__vista-previa"
            >
              <a
                v-for="adj in adjuntosDe(articulo).filter((item) => item.esImagen)"
                :key="`vista-${adj.id}`"
                :href="adj.url"
                target="_blank"
                rel="noopener"
                :title="`Abrir ${adj.nombre}`"
              >
                <img :src="adj.url" :alt="adj.nombre" loading="lazy" />
              </a>
            </div>
            <ul v-if="adjuntosDe(articulo).length" class="cose-at__adjuntos">
              <li v-for="adj in adjuntosDe(articulo)" :key="adj.id">
                <a :href="adj.url" target="_blank" rel="noopener">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="m21 12-8.5 8.5a5 5 0 0 1-7-7L14 5a3.5 3.5 0 0 1 5 5l-8.5 8.5a1.8 1.8 0 0 1-2.5-2.5L16 8" />
                  </svg>
                  {{ adj.nombre }}
                </a>
              </li>
            </ul>
          </div>
        </article>
      </div>

      <p v-if="at.errorOperacion.value" class="cose-at__aviso cose-at__aviso--error" role="alert">
        {{ at.errorOperacion.value }}
      </p>
      <p v-if="at.mensajeOperacion.value" class="cose-at__aviso cose-at__aviso--ok" role="status">
        {{ at.mensajeOperacion.value }}
      </p>

      <footer class="cose-at__composer">
        <div class="cose-at__composer-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            :aria-selected="modo === 'respuesta'"
            :class="{ 'cose-at__tab--on': modo === 'respuesta' }"
            @click="emit('update:modo', 'respuesta')"
          >
            Responder
            <span v-if="at.ticketCerrado.value" class="cose-at__mini">cerrada</span>
            <span v-else-if="at.envio.value !== 'habilitado'" class="cose-at__mini">bloqueado</span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="modo === 'nota'"
            :class="{ 'cose-at__tab--on': modo === 'nota' }"
            @click="emit('update:modo', 'nota')"
          >
            Nota interna
          </button>
          <span
            v-if="modo === 'respuesta' && at.envio.value === 'habilitado' && !at.ticketCerrado.value"
            class="cose-at__modo-prueba"
          >
            Modo pruebas: envío real
          </span>
          <span v-else class="cose-at__composer-destino">
            {{ modo === 'respuesta' ? at.emailCli.value ?? 'Sin correo' : 'Solo para el equipo' }}
          </span>
        </div>

        <div v-if="modo === 'respuesta'" class="cose-at__destinos">
          <div class="cose-at__destino-fila">
            <span class="cose-at__destino-etq">Para</span>
            <span class="cose-at__destino-mail">
              {{ at.emailCli.value ?? 'Sin correo registrado' }}
            </span>
          </div>
          <div class="cose-at__destino-fila">
            <span class="cose-at__destino-etq">CC</span>
            <span v-for="c in copia" :key="c" class="cose-at__destino-chip">
              {{ c }}
              <button
                type="button"
                :aria-label="`Quitar ${c} de copia`"
                @click="quitarCopia(c)"
              >
                ×
              </button>
            </span>
            <form v-if="agregandoCopia" class="cose-at__destino-form" @submit.prevent="confirmarCopia">
              <input
                ref="campoCopia"
                v-model="borradorCopia"
                type="email"
                placeholder="otro@dominio.com"
                aria-label="Añadir dirección en copia"
                @keydown.esc.prevent="cancelarCopia"
                @blur="confirmarCopia"
              />
            </form>
            <button v-else type="button" class="cose-at__destino-add" @click="abrirCopia">
              + Añadir copia
            </button>
            <span v-if="errorCopia" class="cose-at__destino-error">{{ errorCopia }}</span>
          </div>
        </div>

        <div class="cose-at__composer-caja">
          <textarea
            :value="texto"
            rows="3"
            :placeholder="
              modo === 'respuesta'
                ? 'Escriba su respuesta al cliente…'
                : 'Nota visible solo para el equipo…'
            "
            :aria-label="modo === 'respuesta' ? 'Respuesta al cliente' : 'Nota interna'"
            @input="emit('update:texto', ($event.target as HTMLTextAreaElement).value)"
          />

          <div class="cose-at__composer-adjuntos">
            <ul v-if="adjuntos.length" class="cose-at__adjuntos-lista">
              <li v-for="adjunto in adjuntos" :key="adjunto.id">
                <span class="cose-at__adjunto-nombre" :title="adjunto.nombre">
                  {{ adjunto.nombre }}
                </span>
                <span class="cose-at__adjunto-meta">{{ formatearBytes(adjunto.tamano) }}</span>
                <button
                  type="button"
                  class="cose-at__adjunto-quitar"
                  :aria-label="`Quitar ${adjunto.nombre}`"
                  @click="quitarAdjunto(adjunto.id)"
                >
                  ×
                </button>
              </li>
            </ul>
            <div class="cose-at__composer-adjuntar">
              <button
                type="button"
                class="cose-at__btn-adjuntar"
                :disabled="adjuntos.length >= MAX_ADJUNTOS"
                @click="abrirSelector"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="m21 12-8.5 8.5a5 5 0 0 1-7-7L14 5a3.5 3.5 0 0 1 5 5l-8.5 8.5a1.8 1.8 0 0 1-2.5-2.5L16 8" />
                </svg>
                Adjuntar archivo
              </button>
              <span class="cose-at__adjunto-limite">{{ adjuntos.length }}/{{ MAX_ADJUNTOS }}</span>
              <span v-if="errorAdjunto" class="cose-at__aviso-mini">{{ errorAdjunto }}</span>
            </div>
            <input
              ref="selectorArchivos"
              type="file"
              multiple
              class="cose-at__file-input"
              tabindex="-1"
              aria-hidden="true"
              @change="alSeleccionar"
            />
          </div>

          <div class="cose-at__composer-pie">
            <span
              v-if="modo === 'respuesta' && at.ticketCerrado.value"
              class="cose-at__aviso-mini"
            >
              La atención está cerrada. Use «Reabrir» para responder por correo.
            </span>
            <span
              v-else-if="modo === 'respuesta' && at.envio.value !== 'habilitado'"
              class="cose-at__aviso-mini"
            >
              {{ at.decidirRespuesta('x').motivo }}
            </span>
            <span
              v-else-if="modo === 'respuesta' && !at.emailCli.value"
              class="cose-at__aviso-mini"
            >
              El cliente no tiene correo registrado; no se puede responder por correo.
            </span>
            <button
              type="button"
              class="cose-at__btn cose-at__btn--pri"
              :disabled="!puedeEnviar"
              @click="emit('enviar')"
            >
              {{ modo === 'respuesta' ? 'Enviar' : 'Guardar nota' }}
            </button>
          </div>
        </div>

        <div v-if="guiaVisible" class="cose-at__guia-cierre" role="status">
          <p class="cose-at__guia-titulo">No se puede cerrar todavía. Falta:</p>
          <ul>
            <li v-for="faltante in at.faltantesCierre.value" :key="faltante">
              {{ ETIQUETAS_FALTANTE[faltante] }}
            </li>
          </ul>
          <div class="cose-at__guia-acciones">
            <button
              v-if="at.faltantesCierre.value.includes('clasificacion')"
              type="button"
              class="cose-at__btn cose-at__btn--ghost"
              @click="emit('categorizar')"
            >
              Categorizar
            </button>
            <button
              v-if="at.faltantesCierre.value.includes('dominio')"
              type="button"
              class="cose-at__btn cose-at__btn--ghost"
              @click="abrirDominio"
            >
              Editar dominio
            </button>
            <button
              type="button"
              class="cose-at__btn cose-at__btn--ghost"
              @click="mostrarGuiaCierre = false"
            >
              Entendido
            </button>
          </div>
        </div>

        <div class="cose-at__composer-acciones">
          <button type="button" class="cose-at__btn cose-at__btn--ghost" @click="emit('asignar')">
            Asignar
          </button>
          <button type="button" class="cose-at__btn cose-at__btn--ghost" @click="emit('categorizar')">
            Categorizar
          </button>
          <button
            v-if="at.ticketCerrado.value"
            type="button"
            class="cose-at__btn cose-at__btn--ghost cose-at__btn--reabrir"
            :disabled="at.operando.value || !at.ticket.value"
            @click="emit('reabrir')"
          >
            Reabrir
          </button>
          <button
            type="button"
            class="cose-at__btn cose-at__btn--ghost"
            :disabled="at.operando.value || !at.ticket.value"
            @click="intentarResolver"
          >
            Resolver
          </button>
          <span v-if="at.operando.value" class="cose-at__meta">Guardando…</span>
        </div>
      </footer>
    </template>
  </section>
</template>
