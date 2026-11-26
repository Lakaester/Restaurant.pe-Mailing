// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

/* eslint-disable zammad/zammad-detect-translatable-string --
   C.O.S.E. es una interfaz solo en español y sus textos/valores de catálogo no
   forman parte del catálogo de traducción de Zammad (fuente en inglés). Ver
   docs/decisiones.md (D-010). */

import { computed, reactive, ref } from 'vue'

import { conteoAtenciones } from '#desktop/components/layout/cose/contadoresAtenciones.ts'

import {
  actualizarTicket,
  articulosTicket,
  buscarTickets,
  clasificarTicket,
  detalleTicket,
  emailCliente,
  filaDeTicket,
  historialTicket,
  listarAgentes,
  listarEstados,
  notaInterna,
  registrarDominio,
  responderCorreo,
  TAMANO_PAGINA,
  ticketsDeCliente,
  usuarioActual,
  type ZammadAgente,
  type ZammadArticulo,
  type ZammadEntradaHistorial,
  type ZammadEstado,
  type ZammadTicket,
  type ZammadUsuarioActual,
} from '../services/atencionesApi.ts'
import { calcularPrioridadCose } from '../services/prioridadCose.ts'
import {
  buscarSubcategoria,
  contarPorGrupo,
  dominioNegocioValido,
  esEstadoCerrado,
  filtrarAtenciones,
  hayPaginaSiguiente,
  requisitosDeCierre,
  type AtencionFila,
  type FiltrosAtencion,
  type FaltanteCierre,
} from '../services/atencionesDominio.ts'
import { decidirEnvio, modoEnvio, type ModoEnvio } from '../services/politicaEnvio.ts'
import type { AdjuntoSalida } from '../services/adjuntosCose.ts'
import { ZammadRestError } from '../services/zammadRest.ts'

export function useAtenciones(valorEnvio: string | undefined = undefined) {
  const yo = ref<ZammadUsuarioActual | null>(null)
  const estados = ref<ZammadEstado[]>([])
  const filas = ref<AtencionFila[]>([])
  const cargandoBandeja = ref(false)
  const errorBandeja = ref<string | null>(null)
  const pagina = ref(1)
  const total = ref(0)

  const envio = ref<ModoEnvio>(modoEnvio(valorEnvio))

  const filtros = reactive<FiltrosAtencion>({
    texto: '',
    soloMias: false,
    estado: 'todos',
    canal: 'todos',
  })

  const seleccionadoId = ref<number | null>(null)
  const ticket = ref<ZammadTicket | null>(null)
  const emailCli = ref<string | null>(null)
  const articulos = ref<ZammadArticulo[]>([])
  const historial = ref<ZammadEntradaHistorial[]>([])
  const cargandoDetalle = ref(false)
  const errorDetalle = ref<string | null>(null)
  const operando = ref(false)
  const errorOperacion = ref<string | null>(null)
  const mensajeOperacion = ref<string | null>(null)

  const agentes = ref<ZammadAgente[]>([])
  const cargandoAgentes = ref(false)
  const ticketsCliente = ref<ZammadTicket[]>([])
  const cargandoCliente = ref(false)
  const clienteCargado = ref(false)
  const errorCliente = ref<string | null>(null)

  const filasVisibles = computed(() => filtrarAtenciones(filas.value, filtros, yo.value?.id ?? null))
  const conteos = computed(() => contarPorGrupo(filas.value))

  /**
   * Publica el conteo que consume la cabecera del shell. Se hace sobre las
   * mismas filas que muestra la bandeja para que ambas cifras coincidan.
   */
  function publicarConteos() {
    conteoAtenciones.value = contarPorGrupo(filas.value)
  }
  const hayMas = computed(() => hayPaginaSiguiente(filas.value.length, total.value))
  const idEstadoCerrado = computed(
    () => estados.value.find((e) => e.name.trim().toLowerCase() === 'closed')?.id ?? null,
  )
  const idEstadoAbierto = computed(
    () => estados.value.find((e) => e.name.trim().toLowerCase() === 'open')?.id ?? null,
  )

  /**
   * Estado real del ticket abierto. Preferimos el tipo de estado (viene de
   * `/ticket_states?expand=true`); si aún no se cargó, cae al nombre.
   */
  const ticketCerrado = computed(() => {
    const actual = ticket.value
    if (!actual) return false
    const estado = estados.value.find((e) => e.id === actual.state_id)
    return esEstadoCerrado(estado ?? { name: actual.state })
  })

  /** Lo que impide cerrar: lo consume la guía del compositor. */
  const faltantesCierre = computed<FaltanteCierre[]>(
    () => requisitosDeCierre(ticket.value).faltantes,
  )

  /** Prioridad operativa calculada con datos reales; nunca con plazos SLA. */
  const prioridad = computed(() => {
    const actual = ticket.value
    if (!actual) return null
    return calcularPrioridadCose({
      prioridad: actual.priority,
      estado: actual.state ?? '',
      creado: actual.created_at,
      propietarioId: actual.owner_id ?? null,
      clasificado: Boolean(actual.categoria_subcategoria),
      reincidente: ticketsCliente.value.filter((t) => t.id !== actual.id).length > 0,
    })
  })

  function mensajeDe(error: unknown): string {
    if (error instanceof ZammadRestError) {
      if (error.status === 401) return 'La sesión expiró. Vuelva a iniciar sesión.'
      if (error.status === 403) return 'No tiene permisos para esta acción.'
      if (error.status === 404) return 'La atención no existe o no está disponible.'
      return error.message
    }
    return error instanceof Error ? error.message : 'Error inesperado'
  }

  async function cargarAgentes() {
    if (agentes.value.length || cargandoAgentes.value) return
    cargandoAgentes.value = true
    try {
      agentes.value = await listarAgentes()
    } catch (error) {
      errorOperacion.value = mensajeDe(error)
    } finally {
      cargandoAgentes.value = false
    }
  }

  async function cargarCliente360(forzar = false) {
    const actual = ticket.value
    if (!actual || cargandoCliente.value || (clienteCargado.value && !forzar)) return
    cargandoCliente.value = true
    errorCliente.value = null
    try {
      ticketsCliente.value = await ticketsDeCliente(actual.customer_id)
      clienteCargado.value = true
    } catch (error) {
      errorCliente.value = mensajeDe(error)
    } finally {
      cargandoCliente.value = false
    }
  }

  /** Carga la primera página de la bandeja. */
  async function cargarBandeja() {
    cargandoBandeja.value = true
    errorBandeja.value = null
    try {
      const [usuario, pagina1, estadosZammad] = await Promise.all([
        yo.value ? Promise.resolve(yo.value) : usuarioActual(),
        buscarTickets(1, TAMANO_PAGINA),
        estados.value.length ? Promise.resolve(estados.value) : listarEstados(),
      ])
      yo.value = usuario
      estados.value = estadosZammad
      pagina.value = 1
      total.value = pagina1.total_count ?? pagina1.records.length
      filas.value = pagina1.records.map(filaDeTicket)
      publicarConteos()
    } catch (error) {
      errorBandeja.value = mensajeDe(error)
    } finally {
      cargandoBandeja.value = false
    }
  }

  /** Añade la página siguiente sin recargar las anteriores. */
  async function cargarMas() {
    if (cargandoBandeja.value || !hayMas.value) return
    cargandoBandeja.value = true
    errorBandeja.value = null
    try {
      const siguiente = pagina.value + 1
      const resultado = await buscarTickets(siguiente, TAMANO_PAGINA)
      const conocidos = new Set(filas.value.map((f) => f.id))
      const nuevas = resultado.records.map(filaDeTicket).filter((f) => !conocidos.has(f.id))
      filas.value = [...filas.value, ...nuevas]
      pagina.value = siguiente
      total.value = resultado.total_count ?? total.value
      publicarConteos()
    } catch (error) {
      errorBandeja.value = mensajeDe(error)
    } finally {
      cargandoBandeja.value = false
    }
  }

  async function cargarDetalle(id: number) {
    cargandoDetalle.value = true
    errorDetalle.value = null
    try {
      const detalle = await detalleTicket(id)
      const [correo, arts, hist] = await Promise.all([
        emailCliente(detalle.customer_id),
        articulosTicket(id),
        historialTicket(id),
      ])
      if (seleccionadoId.value !== id) return
      ticket.value = detalle
      emailCli.value = correo
      articulos.value = arts
      historial.value = hist
    } catch (error) {
      if (seleccionadoId.value === id) errorDetalle.value = mensajeDe(error)
    } finally {
      if (seleccionadoId.value === id) cargandoDetalle.value = false
    }
  }

  async function seleccionar(id: number | null) {
    seleccionadoId.value = id
    ticket.value = null
    emailCli.value = null
    articulos.value = []
    historial.value = []
    errorDetalle.value = null
    mensajeOperacion.value = null
    errorOperacion.value = null
    ticketsCliente.value = []
    clienteCargado.value = false
    errorCliente.value = null
    if (id === null) return
    cargandoDetalle.value = true
    await cargarDetalle(id)
  }

  /** Ejecuta una operación y solo confirma cuando Zammad responde. */
  async function operar(descripcion: string, accion: () => Promise<unknown>) {
    if (seleccionadoId.value === null) return false
    operando.value = true
    errorOperacion.value = null
    mensajeOperacion.value = null
    const id = seleccionadoId.value
    try {
      await accion()
      mensajeOperacion.value = `${descripcion} confirmado por Zammad.`
      await cargarDetalle(id)
      await cargarBandeja()
      return true
    } catch (error) {
      errorOperacion.value = mensajeDe(error)
      return false
    } finally {
      operando.value = false
    }
  }

  function decidirRespuesta(texto: string) {
    return decidirEnvio({
      modo: envio.value,
      texto,
      destinatario: emailCli.value,
      ticketCerrado: ticketCerrado.value,
    })
  }

  const responder = (texto: string, opciones: { copia?: string[]; adjuntos?: AdjuntoSalida[] } = {}) => {
    const actual = ticket.value
    if (!actual) return Promise.resolve(false)
    const decision = decidirRespuesta(texto)
    if (!decision.permitido) {
      errorOperacion.value = decision.motivo
      return Promise.resolve(false)
    }
    return operar('Respuesta enviada por correo', () =>
      responderCorreo({
        ticketId: actual.id,
        cuerpo: texto,
        destinatario: emailCli.value,
        asunto: `Re: ${actual.title}`,
        copia: opciones.copia,
        adjuntos: opciones.adjuntos,
      }),
    )
  }

  const agregarNota = (texto: string, adjuntos: AdjuntoSalida[] = []) => {
    const actual = ticket.value
    if (!actual) return Promise.resolve(false)
    if (!texto.trim()) {
      errorOperacion.value = 'La nota no puede estar vacía.'
      return Promise.resolve(false)
    }
    return operar('Nota interna guardada', () => notaInterna(actual.id, texto, adjuntos))
  }

  const asignarAMi = () => {
    const actual = ticket.value
    if (!actual || !yo.value) return Promise.resolve(false)
    return operar('Asignación', () => actualizarTicket(actual.id, { owner_id: yo.value!.id }))
  }

  const asignarA = (usuarioId: number) => {
    const actual = ticket.value
    if (!actual) return Promise.resolve(false)
    return operar('Asignación', () => actualizarTicket(actual.id, { owner_id: usuarioId }))
  }

  function textoFaltantes(faltantes: FaltanteCierre[]): string {
    const etiquetas: Record<FaltanteCierre, string> = {
      clasificacion: 'clasificar la atención',
      dominio: 'vincular el dominio',
    }
    return faltantes.map((f) => etiquetas[f]).join(' y ')
  }

  const cambiarEstado = (idEstado: number) => {
    const actual = ticket.value
    if (!actual) return Promise.resolve(false)
    const destino = estados.value.find((e) => e.id === idEstado)
    if (esEstadoCerrado(destino) || (destino == null && idEstado === idEstadoCerrado.value)) {
      const faltantes = faltantesCierre.value
      if (faltantes.length) {
        errorOperacion.value = `No se puede cerrar: falta ${textoFaltantes(faltantes)}.`
        return Promise.resolve(false)
      }
    }
    return operar('Cambio de estado', () => actualizarTicket(actual.id, { state_id: idEstado }))
  }

  /** Reabrir es siempre posible y no depende de la clasificación ni del dominio. */
  const reabrir = () => {
    const actual = ticket.value
    if (!actual || !ticketCerrado.value) return Promise.resolve(false)
    if (idEstadoAbierto.value === null) {
      errorOperacion.value = 'Zammad no tiene un estado «open» configurado.'
      return Promise.resolve(false)
    }
    return operar('Reapertura', () =>
      actualizarTicket(actual.id, { state_id: idEstadoAbierto.value! }),
    )
  }

  const resolver = () => {
    if (idEstadoCerrado.value === null) {
      errorOperacion.value = 'Zammad no tiene un estado «closed» configurado.'
      return Promise.resolve(false)
    }
    return cambiarEstado(idEstadoCerrado.value)
  }

  const clasificar = (categoria: string, subcategoria: string) => {
    const actual = ticket.value
    if (!actual) return Promise.resolve(false)
    if (!categoria || !subcategoria) {
      errorOperacion.value = 'Seleccione categoría y subcategoría.'
      return Promise.resolve(false)
    }
    const par = buscarSubcategoria(categoria, subcategoria)
    if (!par) {
      errorOperacion.value = 'La combinación no pertenece al catálogo oficial.'
      return Promise.resolve(false)
    }
    return operar('Clasificación', () => clasificarTicket(actual.id, categoria, par.value))
  }

  const guardarDominio = (valor: string) => {
    const actual = ticket.value
    if (!actual) return Promise.resolve(false)
    const limpio = dominioNegocioValido(valor)
    if (!limpio) {
      errorOperacion.value =
        'Dominio de negocio no válido. Use un subdominio de restaurant.pe, por ejemplo demo.restaurant.pe. El correo del remitente no define el vínculo.'
      return Promise.resolve(false)
    }
    return operar('Dominio', () => registrarDominio(actual.id, limpio))
  }

  return {
    yo,
    estados,
    filas,
    filasVisibles,
    conteos,
    filtros,
    envio,
    pagina,
    total,
    hayMas,
    cargandoBandeja,
    errorBandeja,
    seleccionadoId,
    ticket,
    ticketCerrado,
    faltantesCierre,
    emailCli,
    articulos,
    historial,
    prioridad,
    agentes,
    cargandoAgentes,
    ticketsCliente,
    cargandoCliente,
    errorCliente,
    cargarAgentes,
    cargarCliente360,
    cargandoDetalle,
    errorDetalle,
    operando,
    errorOperacion,
    mensajeOperacion,
    cargarBandeja,
    cargarMas,
    seleccionar,
    decidirRespuesta,
    responder,
    agregarNota,
    asignarAMi,
    asignarA,
    cambiarEstado,
    reabrir,
    resolver,
    clasificar,
    guardarDominio,
  }
}
