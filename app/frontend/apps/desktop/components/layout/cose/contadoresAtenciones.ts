// Copyright (C) 2012-2026 Zammad Foundation, https://zammad-foundation.org/

import { ref } from 'vue'

export interface ConteoAtenciones {
  abiertos: number
  pendientes: number
  cerrados: number
}

/**
 * Conteo de la bandeja que publica la vista de Atenciones.
 *
 * Vive fuera de los componentes para que la cabecera del shell y los chips de
 * la bandeja muestren exactamente el mismo número. La cabecera no consulta la
 * API por su cuenta: antes contaba sobre 200 tickets y la bandeja sobre los 25
 * cargados, lo que producía cifras contradictorias en la misma pantalla.
 */
export const conteoAtenciones = ref<ConteoAtenciones | null>(null)
