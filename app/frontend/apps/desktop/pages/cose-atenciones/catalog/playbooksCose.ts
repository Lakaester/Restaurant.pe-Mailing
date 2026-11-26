// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

/* eslint-disable zammad/zammad-detect-translatable-string --
   C.O.S.E. es una interfaz solo en español. Ver docs/decisiones.md (D-010). */

/**
 * Playbooks operativos por categoría del catálogo oficial C.O.S.E.
 *
 * Son guías de trabajo estáticas (checklists y plantillas), no métricas ni
 * predicciones: no contienen SLA, tiempos estimados ni datos simulados.
 * La plantilla usa marcadores que se reemplazan con datos reales del ticket.
 */

export interface PlaybookCose {
  categoria: string
  pasos: string[]
  verificaciones: string[]
  plantilla: string
}

const PLANTILLA_BASE =
  'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
  'Estamos revisando su caso de {categoria}. Le responderemos con el detalle del avance.'

function playbook(categoria: string, pasos: string[], verificaciones: string[], plantilla = PLANTILLA_BASE): PlaybookCose {
  return { categoria, pasos, verificaciones, plantilla }
}

export const PLAYBOOKS_COSE: Record<string, PlaybookCose> = {
  'FACTURACIÓN ELECTRÓNICA': playbook(
    'FACTURACIÓN ELECTRÓNICA',
    [
      'Confirmar RUC, razón social y establecimiento del comprobante.',
      'Revisar el estado del comprobante en el OSE/SUNAT con el número reportado.',
      'Si el comprobante fue rechazado, identificar el código de error y corregir el dato de origen.',
      'Reenviar el comprobante y confirmar la recepción con el cliente.',
    ],
    ['Comprobante afectado', 'RUC del cliente', 'Estado en SUNAT', 'Captura del error'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos validando el comprobante electrónico con SUNAT. En cuanto tengamos el resultado, le confirmaremos la corrección.',
  ),
  LOGÍSTICA: playbook(
    'LOGÍSTICA',
    [
      'Identificar el pedido y la sede de entrega.',
      'Confirmar la dirección y la ventana horaria con el cliente.',
      'Verificar con el rider o la central el estado del despacho.',
      'Informar el resultado y registrar la novedad en el ticket.',
    ],
    ['Número de pedido', 'Sede', 'Dirección de entrega', 'Estado del despacho'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos verificando el estado de su pedido con el equipo de logística y le confirmaremos a la brevedad.',
  ),
  INTEGRACIONES: playbook(
    'INTEGRACIONES',
    [
      'Confirmar el sistema o canal integrado (POS, delivery, facturación).',
      'Solicitar el identificador del pedido o el mensaje de error exacto.',
      'Verificar credenciales, endpoint y estado del servicio.',
      'Reproducir el fallo y documentar el resultado en la nota interna.',
    ],
    ['Sistema integrado', 'Mensaje de error', 'Identificador del pedido', 'Fecha y hora del fallo'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos revisando la integración con el sistema reportado y le informaremos el diagnóstico.',
  ),
  SOFTWARE: playbook(
    'SOFTWARE',
    [
      'Reproducir el comportamiento con los pasos indicados por el cliente.',
      'Confirmar navegador, dispositivo y versión del sistema.',
      'Identificar si el problema es de datos, permisos o funcionalidad.',
      'Registrar el caso para Desarrollo si requiere cambio de producto.',
    ],
    ['Pasos para reproducir', 'Navegador o dispositivo', 'Captura o video', 'Usuario afectado'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos reproduciendo el caso que nos reporta para identificar el origen del problema.',
  ),
  GESTIÓN: playbook(
    'GESTIÓN',
    [
      'Confirmar la solicitud y el área responsable.',
      'Validar la documentación o autorización necesaria.',
      'Registrar la gestión en el historial operativo.',
      'Confirmar el resultado al cliente.',
    ],
    ['Tipo de solicitud', 'Área responsable', 'Documento de sustento'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos gestionando su solicitud con el área responsable y le confirmaremos el resultado.',
  ),
  ADMINISTRATIVO: playbook(
    'ADMINISTRATIVO',
    [
      'Confirmar el documento o trámite solicitado.',
      'Validar los datos del cliente y de la empresa.',
      'Derivar al área administrativa cuando corresponda.',
      'Confirmar el plazo de respuesta acordado internamente.',
    ],
    ['Documento solicitado', 'Datos de la empresa', 'Área que atiende'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos atendiendo su solicitud administrativa y le confirmaremos el avance.',
  ),
  OPERATIVO: playbook(
    'OPERATIVO',
    [
      'Confirmar la sede y el servicio afectado.',
      'Verificar si el incidente afecta a otros locales.',
      'Registrar la incidencia y activar al equipo de soporte.',
      'Informar el estado del servicio al cliente.',
    ],
    ['Sede afectada', 'Servicio afectado', 'Alcance del incidente', 'Hora de inicio'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos atendiendo la incidencia operativa reportada y le informaremos el avance.',
  ),
  CAPACITACIÓN: playbook(
    'CAPACITACIÓN',
    [
      'Confirmar el tema y el público de la capacitación.',
      'Identificar la sede y la modalidad solicitada.',
      'Coordinar la sesión con el equipo de capacitación.',
      'Confirmar la fecha y los participantes.',
    ],
    ['Tema solicitado', 'Sede', 'Cantidad de participantes', 'Modalidad'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos coordinando la capacitación solicitada y le confirmaremos la programación.',
  ),
  SERVIDOR: playbook(
    'SERVIDOR',
    [
      'Confirmar el servicio o la sede sin conexión.',
      'Verificar el estado del servidor y del enlace de red.',
      'Escalar a infraestructura si el servicio no responde.',
      'Informar el estado y la recuperación al cliente.',
    ],
    ['Sede', 'Servicio afectado', 'Hora de caída', 'Usuarios afectados'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos verificando el servicio reportado con el equipo de infraestructura.',
  ),
  'SIN HOMOLOGAR': playbook(
    'SIN HOMOLOGAR',
    [
      'Comprender la solicitud y confirmarla con el cliente.',
      'Clasificar el caso con la categoría más cercana del catálogo.',
      'Registrar la consulta para homologación.',
      'Responder con el resultado de la revisión.',
    ],
    ['Descripción de la solicitud', 'Canal de origen', 'Área que puede homologar'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos revisando su solicitud para asignarle la categoría operativa correspondiente.',
  ),
  RECLAMO: playbook(
    'RECLAMO',
    [
      'Escuchar y registrar el reclamo con los datos exactos.',
      'Confirmar la sede, la fecha y el comprobante involucrado.',
      'Derivar al área responsable y registrar la acción tomada.',
      'Responder al cliente con la solución o el estado del caso.',
    ],
    ['Motivo del reclamo', 'Sede', 'Fecha del incidente', 'Comprobante'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Lamentamos lo ocurrido. Estamos revisando su reclamo y le daremos respuesta a la brevedad.',
  ),
  QUEJA: playbook(
    'QUEJA',
    [
      'Registrar la queja con la descripción del cliente.',
      'Confirmar la sede y el colaborador involucrado.',
      'Derivar al área responsable para la revisión.',
      'Responder con la acción adoptada.',
    ],
    ['Motivo de la queja', 'Sede', 'Colaborador involucrado', 'Fecha'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Tomamos muy en cuenta su queja y ya la estamos revisando con el área responsable.',
  ),
  DEVOLUCIÓN: playbook(
    'DEVOLUCIÓN',
    [
      'Confirmar el pedido, el monto y el motivo de la devolución.',
      'Validar la política de devolución aplicable.',
      'Registrar la solicitud para el área de gestión.',
      'Confirmar el estado de la devolución al cliente.',
    ],
    ['Número de pedido', 'Monto', 'Motivo', 'Comprobante de pago'],
    'Hola {cliente}:\n\nGracias por comunicarse con Restaurant.pe por la atención #{numero}. ' +
      'Estamos revisando su solicitud de devolución y le confirmaremos el resultado.',
  ),
}

const GENERICO: PlaybookCose = playbook(
  'SIN CATEGORÍA',
  [
    'Confirmar el motivo de la consulta con el cliente.',
    'Clasificar la atención con el catálogo oficial.',
    'Registrar los datos necesarios en el ticket.',
    'Responder con el siguiente paso concreto.',
  ],
  ['Motivo de la consulta', 'Sede o sistema involucrado', 'Datos de contacto'],
)

export function playbookDe(categoria: string | null | undefined): PlaybookCose {
  if (!categoria) return GENERICO
  return PLAYBOOKS_COSE[categoria] ?? GENERICO
}

/** Reemplaza los marcadores de la plantilla con datos reales. */
export function plantillaDe(
  categoria: string | null | undefined,
  datos: { cliente: string; numero: string },
): string {
  return playbookDe(categoria)
    .plantilla.replaceAll('{cliente}', datos.cliente || 'cliente')
    .replaceAll('{numero}', datos.numero || '—')
    .replaceAll('{categoria}', (categoria ?? 'su caso').toLowerCase())
}
