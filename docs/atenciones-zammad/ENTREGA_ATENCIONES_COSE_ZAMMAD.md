# ENTREGA — Atenciones C.O.S.E. sobre Zammad 7.2.3 (versión candidata)

**Fecha:** 17/11/2026 — **actualizado 25/11/2026**
**Repositorio:** `/home/acast/mailing` (WSL), rama `cose/personalizaciones`, HEAD `27d33095` (publicado en GitHub).
**Estado (26/11/2026):** versión candidata con **envío real verificado**, **reglas de cierre/respuesta bloqueantes** y **mejora visual** (fuente ampliada, HTML saneado y miniaturas de imágenes). **66/66 pruebas**, cero errores de `oxlint`/stylelint y type-check dirigido limpio. Build de producción y paridad completa con el módulo de referencia siguen pendientes. Detalle en `VALIDACION_FUNCIONAL_ATENCIONES_COSE.md`; estado y brechas al 25/11 en §§13–14.

## 1. Qué se entregó

Una pantalla nueva **«Atenciones»** dentro de Zammad, en el menú principal, con tres zonas como la referencia de C.O.S.E.:

| Zona | Contenido | Datos |
|---|---|---|
| Bandeja (288 px) | Buscador, chips Todas/Abiertas/Pendientes/Cerradas con contador, canal, «Asignadas a mí», lista de tickets | `GET /tickets/search` |
| Conversación (flexible) | Cabecera del ticket, acciones (Asignar a mí, estado, Resolver), hilo de artículos con adjuntos, compositor con **Responder por correo** y **Nota interna** | `GET /ticket_articles/by_ticket/:id`, `POST /ticket_articles`, `PUT /tickets/:id` |
| Panel operativo (420–520 px) | Cliente (correo, dominio, responsable), registro operativo con clasificación oficial, pestañas Resumen / Actividad / Operación / Historial | `GET /users/:id`, `GET /ticket_history/:id`, `PUT /tickets/:id` |

**Integración por arquitectura:** la página se registra con `routes.ts` dentro de `pages/`, que Zammad descubre por glob. **No se modificó ningún archivo del núcleo.** Los CSS del tema C.O.S.E. se reutilizan con sus variables `--cose-*`.

### Archivos nuevos (todos bajo `app/frontend/apps/desktop/pages/cose-atenciones/`)

| Archivo | Función |
|---|---|
| `routes.ts` | Ruta `/cose/atenciones/:ticketId?`, entrada de menú, permiso `ticket.agent` |
| `views/CoseAtencionesView.vue` | Pantalla de tres zonas |
| `composables/useAtenciones.ts` | Estado y operaciones; cada una confirma solo tras respuesta de Zammad |
| `services/zammadRest.ts` | Cliente REST con cookie de sesión y `X-CSRF-Token`; sin tokens en JavaScript |
| `services/atencionesApi.ts` | Llamadas a rutas REST verificadas en `config/routes/ticket.rb` y `user.rb` |
| `services/atencionesDominio.ts` | Reglas puras: filtros, grupos de estado, clasificación del par, saneado HTML, fechas en America/Lima |
| `catalog/catalogo-cose.ts` | Catálogo generado desde `catalogo-oficial.json` (13 categorías, 65 subcategorías) |
| `services/__tests__/atencionesDominio.spec.ts` | 16 pruebas de las reglas |

Como referencia, la página **no** modificó nada de `docs/captures/`, ni `CategoryData.ts`, ni `public.v_unificado_norm`, ni la base de datos.

## 2. Verificación realizada

| Verificación | Resultado | Evidencia |
|---|---|---|
| Reglas puras (filtros, estados, catálogo, dominio, texto) | **15 OK, 0 fallos, 1 omitida** | Ejecutadas con `tsx` (Node 24) sobre copias en `%TEMP%` |
| Pendiente: prueba que necesita DOM (`textoDeCuerpo` con HTML) | **No ejecutada** | Requiere `DOMParser`; no hay navegador en la prueba |
| TypeScript estricto de la capa de servicio, API y catálogo | **0 errores** | `tsc --noEmit --strict` |
| Consistencia del catálogo | 13 categorías, 65 subcategorías, 3 valores repetidos | Verificado en código y en la prueba |
| Cambios en el núcleo de Zammad | **Ninguno** | `git status`: solo aparece la carpeta nueva y los archivos sin versionar previos |

**Actualización de verificación (17/11/2026, segunda fase):**

- **Vitest dentro de Zammad: 23/23 pruebas aprobadas** (20 de dominio + 3 de barrera de correo), incluida la prueba con `DOMParser`.
- **`vue-tsc` dirigido a los archivos nuevos: 0 errores.** El `vue-tsc` de todo el proyecto agotó la memoria (OOM del proceso, no errores de código).
- **Aplicación en navegador: verificada** en `http://localhost:3000/desktop/cose/atenciones`: tres zonas, bandeja con 4 tickets, conversación, adjunto, clasificación, dominio, nota e historial. Sin errores de consola.
- **API en vivo: verificada** en todos los pasos del flujo (ver documento de validación).
- **Sin verificar:** envío de correo (barrera activa), permisos con un usuario sin `ticket.agent`, diseño a tres columnas con viewport ancho, botón «Cargar más» con más de 25 tickets y build de producción.

## 3. Referencia visual

La captura indicada (`/mnt/data/image(20261117-212844).png`) **no existe** en el entorno. Las dos imágenes recientes de `Descargas` tampoco son el módulo Atenciones (una es la auditoría de insumos de otro sistema y otra es un error de Rappi). Por eso la maquetación toma como referencia el **código real** del módulo Atenciones de C.O.S.E. (`restaurant-bi/frontend/src/pages/cope/Atenciones.tsx`: bandeja `w-72`, workspace flexible, panel `clamp(420px, 32vw, 520px)`). **No hay comparación de píxeles con la captura.** Si se entrega la captura, debe compararse antes de aceptar la similitud visual.

## 4. Riesgos antes de usar la pantalla

1. **Responder envía correo real.** `POST /ticket_articles` con `type: email` utiliza el canal configurado en Zammad. La pantalla arranca **bloqueada** (`VITE_COSE_ENVIO_CORREO` sin definir) y solo se habilita al iniciar Vite con `VITE_COSE_ENVIO_CORREO=habilitado`; en ese modo la UI muestra «Modo pruebas: envío real». Se realizó **una** prueba controlada a la propia cuenta del solicitante (ticket 40, §13). Para cualquier otra prueba debe usarse un buzón aislado.
2. **Búsqueda con `query: '*'`.** Verificada en vivo: HTTP 200, `total_count=4`, `page`/`per_page` funcionan. Búsqueda por término también (`recap` → ticket 91009).
3. **Atributo `categoria_subcategoria`.** Confirmado en vivo: existe, es `tree_select` con 13 categorías y 65 hojas, idéntico al catálogo oficial. `dominio` existe como `input`.
4. **Valores repetidos del catálogo.** Resuelto: se creó el campo `cose_categoria` (ObjectManager id 62) y se escribe la categoría junto a la hoja. Verificado con el par ambiguo `SERVIDOR · redes_y_conexiones` y después `OPERATIVO · caída_del_servidor`.
5. **Catálogo duplicado en el frontend.** `catalog/catalogo-cose.ts` es una copia generada. Cualquier cambio en el catálogo oficial debe regenerarlo.

## 5. Brechas frente a Zendesk (matriz de paridad, resumen)

| Funcionalidad de Atenciones C.O.S.E. | Estado en esta entrega |
|---|---|
| Bandeja con búsqueda y filtros reales | **Parcial:** trae los 200 tickets más recientes; el filtrado es en el cliente. Sin paginación real |
| Conversación con artículos originales | **Implementado** (sin verificar en vivo) |
| Adjuntos | **Implementado y verificado:** adjuntos por artículo en el compositor (imágenes, PDF, Office, ZIP, `.p12`/`.pfx`); 10 MB por archivo, 10 por mensaje; MIME `application/x-pkcs12` para certificados. Enlace de descarga en el hilo |
| Responder por correo | **Implementado y verificado con envío real** (25/11): destinatario, CC, adjuntos y `delivery_status=success` (§13) |
| Notas internas | **Implementado y verificado:** texto y adjuntos en `type=note internal=true`, sin salida al cliente |
| Asignar | **Parcial:** solo «Asignar a mí». Falta asignar a otro agente |
| Cambiar estado | **Implementado** (verificado en API y UI) |
| Clasificar (categoría y subcategoría) | **Implementado** con limitación de valores repetidos (§4.4) |
| Registrar dominio del cliente | **Implementado:** manual desde la cabecera del ticket y desde el panel; se guarda en `dominio` (§13) |
| Historial y actividad | **Parcial:** lista cruda de `ticket_history` y de artículos; formato sin verificar |
| Operación | **Parcial:** resumen de clasificación, responsable y estado |
| Resolver | **Implementado:** cambia al estado `closed` si existe |
| SLA | **Pendiente de integración:** se muestra el aviso, sin plazos calculados |
| WhatsApp, Rappi, PedidosYa, Uber, Didi, integraciones | **Excluido por alcance** |
| Estado por defecto al entrar | **No cambiado:** Atenciones aparece en el menú, pero el inicio sigue siendo el de Zammad |

## 6. Plan de pruebas pendiente (antes de la candidata)

1. Levantar Zammad con memoria suficiente y autorización.
2. Abrir `/cose/atenciones` con un agente de prueba y verificar consola limpia.
3. Probar búsqueda, cada chip, «Asignadas a mí» y canal.
4. Seleccionar un ticket de prueba: conversación, adjunto, HTML saneado.
5. Nota interna; respuesta **solo con canal de pruebas**.
6. Asignar, cambiar estado, clasificar (válida, inválida y valor repetido) y resolver. Confirmar en la base de datos o en la API que cada cambio persiste.
7. Permisos: un usuario sin `ticket.agent` no debe ver la ruta.
8. Ejecutar `npx vitest run app/frontend/apps/desktop/pages/cose-atenciones` y el type-check de Zammad.

## 7. Plan de reversión

- Eliminar la carpeta `app/frontend/apps/desktop/pages/cose-atenciones/`. Al desaparecer `routes.ts`, la entrada de menú y la ruta desaparecen sin afectar a nada más.
- Existe **un** cambio de esquema en la base local de desarrollo: atributo `cose_categoria` (ObjectManager id 62), creado con la API nativa y migrado con `object_manager_attributes_execute_migrations`. Para revertirlo: `DELETE /api/v1/object_manager_attributes/62` y volver a ejecutar las migraciones de atributos (esto elimina la columna; **no hacerlo sin antes decidir qué se hace con los datos ya registrados**).
- No hay cambios en migraciones de Rails ni en el núcleo de Zammad.
- Si se hubiera enviado algún correo desde la pantalla, no es reversible; por eso §4.1 exige canal de pruebas.

## 8. Dependencias

- Zammad 7.2.3 en ejecución y sesión de agente.
- Permiso `ticket.agent`.
- Catálogo oficial generado (`catalog/catalogo-cose.ts`).
- Canal de correo configurado (solo para responder).
- Decisión sobre valores repetidos y sobre el atributo `categoria_subcategoria` (§4.3–4.4).

## 9. Guía breve de uso (cuando esté verificado)

1. Iniciar Zammad (`bundle exec script/rails server -b 127.0.0.1 -p 3000` y Vite) con memoria suficiente.
2. Entrar como agente y abrir directamente **`http://localhost:3000/desktop/cose/atenciones`**. La URL `/cose/atenciones` **no existe** en Rails: el frontend se sirve bajo `/desktop/`. La entrada «Atenciones» del menú principal debe llevar a esa ruta.
3. Seleccionar una atención en la bandeja: la conversación y el panel se cargan a la derecha.
4. Clasificar en el panel operativo; asignar, cambiar estado o resolver con los botones de la cabecera.
5. Responder por correo o guardar una nota interna en la pestaña correspondiente.

## 10. Confirmación

- No se hizo commit ni push. No se cambió de rama.
- No se modificó el proyecto Windows `C:\dev\mailing`.
- No se conectó a PostgreSQL empresarial ni se usaron credenciales.
- Durante la fase de validación, la creación del atributo y su migración provocaron un **OOM** que terminó puma, websocket y worker; se restauraron los tres con los comandos documentados en `Procfile.dev`. Estado final: puma, websocket, worker y Vite activos; Rails responde 200. No se detuvo ningún servicio ajeno ni se modificó su configuración.
- No se modificó ningún archivo del núcleo de Zammad.
- **Se creó un atributo de ObjectManager** en la base local de desarrollo (`cose_categoria`). Ver §7.

## 11. Extensión global de la identidad (18/11/2026)

La entrega dejó de ser un módulo aislado:

- `Atenciones` se registró como **alias `/`** de la ruta Vue, por delante del Dashboard en el orden del glob, para que sea la pantalla de entrada del agente. Debe confirmarse en navegador que gana la precedencia.
- Nueva entrada **SLA** en la navegación principal, con pantalla honesta de «integración pendiente» y sin métricas simuladas.
- Bloque 7 de los tres archivos `99-cose-theme.css`: marca C.O.S.E. en la barra lateral, enlaces y encabezados en paleta institucional, table headers y selección, y elemento activo de navegación en naranja. Aplica a frontend Vue desktop, móvil y login/frontend clásico.
- Tres columnas de Atenciones conservadas hasta 700 px (antes se apilaban por debajo de 1100 px).
- `vue-tsc` dirigido a `cose-atenciones` + `cose-sla`: **0 errores**. Ambos módulos aparecen en el router servido por Vite.

Detalle y guion de presentación: `ENTREGA_PRESENTACION_ZAMMAD_COSE.md`.

## 12. Estado al 20/11/2026 — publicación, shell y brechas

### 12.1 Publicación en Git

| Elemento | Valor |
|---|---|
| Repositorio remoto | `https://github.com/Lakaester/Restaurant.pe-Mailing.git` (**privado**) |
| Rama de trabajo | `cose/personalizaciones`, HEAD `27d33095`, idéntico al remoto |
| Rama base | `main`, HEAD `80e0f313` (Zammad 7.2.3) |
| Árbol de trabajo | Limpio (0 archivos modificados o sin versionar) |
| Remotos locales | `origin=/mnt/c/dev/mailing` (push deshabilitado), `upstream=zammad` (solo lectura) |
| CI | `.github/workflows/cose-ci.yml` (lint y pruebas del módulo) |

Commits de la fase: `75913882` (preparación), `329d3d92` (CI), `d977d01f` (docs), `aa087144` (parches al *addon weave*), `27d33095` (ESLint limpio).

### 12.2 Shell y layout

- Cabecera propia `CoseHeader.vue`: marca, indicadores reales (21/0/9), usuario, salir y barra de módulos con estado activo (Atenciones, SLA, Visión general, Base de conocimiento). No depende del rail nativo, que se colapsa a 56 px por debajo de 1024 px.
- Los parches al núcleo (`LayoutPage.vue`, `LeftSidebarHeader.vue`) se aplican **en build** mediante `app/frontend/build/addonWeave/`; los archivos del núcleo siguen intactos en disco.
- Rejilla con `grid-rows-[minmax(0,1fr)]` y `#main-content` con `min-h-0 overflow-hidden`: cada columna tiene scroll interno real. Medido a 942 px de ancho: sidebar 225, bandeja 210, conversación 297, panel 210; `hilo` scrollHeight 1198 / clientHeight 24 y lista 2746 / 99.
- Panel operativo con `container-type: inline-size`: los campos se apilan por debajo de 320 px y correo/dominio ya no se parten letra por letra. La barra de acciones usa `flex-wrap`.

### 12.3 Pruebas y lint

- `pnpm exec vitest run app/frontend/apps/desktop/pages/cose-atenciones app/frontend/apps/desktop/components/layout/cose` → **3 archivos, 29 pruebas aprobadas**: 20 de dominio, 3 de la barrera de correo y 6 del *weave* del layout.
- Los archivos C.O.S.E. no tienen errores de ESLint/oxlint; el stylelint del tema quedó corregido.
- `vue-tsc` completo y build de producción **no ejecutados** por falta de memoria en el entorno (2 vCPU, ~2,9 GB).

### 12.4 Brechas frente al módulo de referencia

Implementado: shell, bandeja con buscador/chips/paginación, conversación con adjuntos, compositor (correo bloqueado por defecto y nota interna), panel operativo (cliente, clasificación, dominio, historial), asignar a mí, estado, resolver, SLA como marcador honesto.

No implementado todavía: Copiloto, Cliente 360, Diagnóstico FE, Centro de resolución, workspaces por categoría, `prioridad-engine`, `SiguienteRecomendacion`, `ProgresoAtencion`, `TicketRecomendado`, pestañas Producto/Diagnóstico/Developer, asignación a otro agente, métricas SLA reales y envío real de correo.

### 12.5 Limitación del entorno de desarrollo

La ruta responde `200` por HTTP y su módulo carga, pero en este equipo (2 vCPU, ~2,9 GB) el grafo de módulos de Vite tarda más de dos minutos en resolverse a través del proxy de Rails y la SPA se queda en «Loading…»; una petición de módulo llegó a medir 132 s. **No es un fallo de la ruta**: es rendimiento del entorno. Para pruebas visuales se recomienda 4 vCPU y 6–8 GB, o un build de producción.

---

## 13. Estado al 25/11/2026 — shell, compositor y envío real verificado

### 13.1 Shell de producto

- **Barra lateral nativa oculta solo en Atenciones**, mediante CSS anclado en `#primary-sidebar:has(+ #main-content[data-zammad-target='CoseAtenciones'])`. El resto de rutas conserva su navegación. No se tocó ningún archivo del núcleo.
- **Navegación de dos entradas:** `Atenciones` y `Configuración`. Se retiraron SLA, Visión general y Base de conocimiento de la cabecera C.O.S.E.
- **Contadores unificados:** la cabecera consume el mismo conteo que publica la bandeja (`components/layout/cose/contadoresAtenciones.ts`). Antes la cabecera contaba sobre 200 tickets y los chips sobre 25, con cifras contradictorias.
- Medición en navegador (viewport 702 px): sidebar `display:none` y ancho 0; rejilla `702px`; nav `["Atenciones","Configuración"]`; contadores `15/0/10` idénticos a los chips `Todas 25 / Abiertas 15 / Pendientes 0 / Cerradas 10`.

### 13.2 Compositor de respuesta

| Elemento | Comportamiento | Evidencia |
|---|---|---|
| Destinatario principal | Correo real del cliente, sin inventar | `vcastagnino@restaurant.pe` |
| Copia (CC) | Chips añadibles/quitables; valida formato, duplicados, destinatario principal y máximo 10 | Chip `vcastagnino+prueba@restaurant.pe` |
| Adjuntos | Botón «Adjuntar archivo»; múltiples; barra con nombre y tamaño; 10 MB/archivo y 10 por mensaje | `captura-prueba.png` 70 B y `certificado-prueba.pfx` 64 B |
| Adjuntos en notas | Misma mecánica en «Nota interna», sin salida al cliente | `nota-interna.png` |
| Dominio | Chip editable en la cabecera y campo en el panel; se guarda en `dominio` | «Dominio confirmado por Zammad» |
| Modo pruebas | Aviso «Modo pruebas: envío real» cuando la variable está habilitada | Capturado en UI |
| BCC | **No incluido**: el artículo de Zammad no tiene columna `bcc`; solo existe `system_bcc` global | — |

### 13.3 Envío real de extremo a extremo

Prueba controlada a la propia cuenta del solicitante, con un ticket creado para tal fin:

| Paso | Resultado |
|---|---|
| Ticket de prueba | id **40**, número **91040**, grupo *Soporte Especializado*, cliente `vcastagnino@restaurant.pe` |
| Artículo creado | id **41**, `type=email`, `sender=Agent`, `internal=false` |
| Destinatarios | `to="vcastagnino@restaurant.pe"`, `cc="vcastagnino+prueba@restaurant.pe"` |
| Adjuntos del artículo | `captura-prueba.png` → `image/png`; `certificado-prueba.pfx` → `application/x-pkcs12` |
| Estado de entrega | `delivery_status="success"`, `delivery_channel_id=4` (Google::Account) |
| Mensaje crudo `.eml` | `ticket-91040-41.eml`, 1818 B; cabeceras `To`, `Cc`, `MIME-Version: 1.0`, `multipart/mixed`; ambos `filename` y ambos MIME presentes |
| Retorno del correo | El buzón recibió el mensaje y Zammad lo importó como artículo 42 del mismo ticket, confirmando la entrega |
| Nota interna con adjunto | Artículo `type=note`, `internal=true`, con `nota-interna.png`; visible en el hilo con estilo de nota |

### 13.4 Pruebas y lint

| Comprobación | Comando | Resultado |
|---|---|---|
| Vitest del módulo | `vitest run app/frontend/apps/desktop/pages/cose-atenciones` | **60/60** (5 archivos: dominio, prioridad, playbooks, adjuntos, barrera) |
| Lint | `oxlint` sobre `cose-atenciones`, `layout/cose` y el CSS del tema | **0 errores, 0 avisos** (28 archivos) |
| Type-check | `vue-tsc --noEmit` completo | **OOM** del proceso a 1,5 GB (el entorno tiene 2,9 GB); no es un error de código |
| Type-check dirigido | `vue-tsc --noEmit -p tsconfig.cose-check.json` (temporal, ya eliminado) | **0 errores en `cose-atenciones` y `layout/cose`**; solo 2 diagnósticos preexistentes en `shared/plugins/directives/tooltip` por falta de `@types/node` en este entorno |

### 13.5 Pendientes y límites de esta verificación

- **`vue-tsc --noEmit` completo:** sigue sin poder ejecutarse por memoria. El dirigido cubre todo el código nuevo y modificado.
- **Viewport de escritorio ancho:** la verificación visual se hizo a 702 px. Falta repetirla a 1366 px.
- **Asignar a otro agente**, Copiloto, Cliente 360, Diagnóstico FE, SLA real y build de producción siguen fuera de alcance.
- **BCC** no está disponible en el contrato de `ticket_articles`.
- El ticket 40 y sus artículos quedan en la base local de desarrollo como datos de prueba.

---

## 14. Reglas de cierre y respuesta (25/11/2026, segunda tanda)

### 14.1 Reglas

| Situación | Comportamiento |
|---|---|
| Atención cerrada + «Responder» | Bloqueado: «La atención está cerrada. Reábala para responder por correo.» El botón Enviar sigue deshabilitado aunque haya texto |
| Atención cerrada + «Nota interna» | Permitida: la nota no sale al cliente |
| Atención cerrada + «Reabrir» | Botón en la fila de acciones, visible solo si está cerrada; cambia el estado a `open` y no exige clasificación ni dominio |
| «Resolver» sin requisitos | Botón activo: no cierra y muestra una guía con lo que falta y atajos a «Categorizar» y «Editar dominio» |
| «Resolver» con requisitos | Confirmación y cierre; el compositor pasa a modo cerrado |
| Categorizado | `categoria_subcategoria` **y** `cose_categoria` (par que escribe el modal «Categorizar») |
| Dominio vinculado | `dominio` guardado y válido; el inferido del correo no cuenta |

### 14.2 Implementación

- `listarEstados` pide `/ticket_states?expand=true`, que aporta `state_type`; `ZammadEstado` incluye ese campo.
- `esEstadoCerrado()` usa `state_type ∈ {closed, merged, removed}` y cae al nombre del estado si el tipo no está disponible.
- `requisitosDeCierre()` calcula clasificación y dominio; `faltantesCierre` se expone desde `useAtenciones`.
- `decidirEnvio()` recibe `ticketCerrado` y rechaza antes que por texto o destinatario; `responder()` usa la misma decisión.
- `cambiarEstado()` bloquea **cualquier** transición hacia un estado cerrado si hay faltantes (no solo el botón Resolver). `reabrir()` queda exento.
- La guía de cierre se muestra en el compositor con los faltantes y sus atajos; se oculta al corregirlos o al cambiar de ticket.

### 14.3 Evidencia

| Verificación | Resultado |
|---|---|
| Ticket 40 abierto, sin clasificar | Al pulsar Resolver aparece la guía «Falta: Clasificar la atención»; el ticket sigue `open` |
| Clasificación desde el modal | `categoria_subcategoria=caída_del_servidor`, `cose_categoria=OPERATIVO`; la guía desaparece |
| Cierre | Confirmación aceptada en la prueba automatizada; ticket 40 queda `state_id=4` (`closed`) |
| Compositor cerrado | Pestaña «Responder cerrada», sin «Modo pruebas», botón «Reabrir» visible, Enviar deshabilitado con texto escrito |
| Nota en cerrado | «Guardar nota» habilitada con texto |
| Reabrir | Ticket 40 vuelve a `open`, mensaje «Reapertura confirmado por Zammad», desaparece «Reabrir» y reaparece «Modo pruebas»; Enviar habilitado |
| Ticket 39 (cerrado, no modificado) | Misma presentación: respuesta bloqueada y «Reabrir» visible |
| Pruebas | **60/60**; `oxlint` 0 errores; type-check dirigido 0 errores en el módulo |

### 14.4 Limite de alcance

Las reglas se aplican en la vista C.O.S.E. y en su composable. La API REST, la UI nativa de Zammad y la app móvil pueden seguir cerrando o respondiendo: un bloqueo en servidor exigiría tocar el núcleo o mecanismos fuera del alcance acordado.

---

## 15. Observación del negocio: dominio de negocio vs. dominio del correo (25/11)

### 15.1 Observación

Los clientes suelen escribir desde correos externos (por ejemplo Gmail) aunque pertenezcan a un negocio dentro de `restaurant.pe`. Para trazabilidad, el asesor debe vincular la atención al **dominio de negocio** del cliente (por ejemplo `demo.restaurant.pe`), no al dominio del remitente.

Antes del cambio:

- `dominioDeCliente()` infería el dominio del correo y la UI lo mostraba como dominio del cliente cuando el ticket no tenía valor guardado.
- `normalizarDominio()` aceptaba cualquier dominio con punto, así que `gmail.com` era válido.
- `requisitosDeCierre()` daba por vinculado cualquier dominio no vacío.

Dato real que motivó el ajuste: el ticket **91007** (`vcastagnino09@gmail.com`) tenía `dominio=gmail.com`.

### 15.2 Regla acordada

| Punto | Decisión |
|---|---|
| Fuente del vínculo | Solo la escribe el asesor; el correo del remitente no participa en la vinculación |
| Formato | Subdominio dentro de `restaurant.pe` (`demo.restaurant.pe`, `uno.dos.restaurant.pe`) |
| Raíz `restaurant.pe` | **No válida** para cerrar: no identifica un negocio concreto |
| Dominio externo (`gmail.com`, `fireflies.ai`, etc.) | **No válido** como vínculo |
| Dominio inferido del correo | **No se muestra** en ninguna pantalla de C.O.S.E. |

### 15.3 Implementación

- `dominioNegocioValido()` sustituye a `dominioDeCliente()`: normaliza y exige terminar en `.restaurant.pe` con al menos una etiqueta de subdominio.
- `guardarDominio()` usa esa validación y devuelve el mensaje: «Dominio de negocio no válido. Use un subdominio de restaurant.pe, por ejemplo demo.restaurant.pe. El correo del remitente no define el vínculo».
- `requisitosDeCierre()` exige `dominioNegocioValido(ticket.dominio)`; la raíz y los dominios de correo cuentan como faltante.
- `dominio` desaparece del composable: no hay fallback inferido en la cabecera ni en el panel.
- Etiquetas y textos: «Dominio de negocio vinculado» en Cliente 360, Copiloto y Diagnóstico; «Subdominio en restaurant.pe» en el panel; avisos de cierre actualizados.

### 15.4 Datos y verificación

- Ticket **91007**: `dominio=gmail.com` → **`demo.restaurant.pe`** (corrección autorizada sobre datos de prueba).
- Ticket **40**: con `restaurant.pe` (raíz), «Resolver» mostró el faltante de dominio. Al intentar guardar `gmail.com`, la UI rechazó con el mensaje anterior. Al guardar `demo.restaurant.pe`, el aviso fue «Dominio confirmado por Zammad», el chip cambió y la guía desapareció.
- No se muestra ya «Dominio del correo» en la interfaz.
- `vitest`: **60/60** (incluye los casos nuevos de `dominioNegocioValido` y del faltante de dominio con raíz/correo). `oxlint`: 0 errores. Type-check dirigido: 0 errores en el módulo.

### 15.5 Limite

Se acepta texto libre con sufijo `.restaurant.pe`; no hay catálogo oficial de subdominios conectado. Si se entrega esa lista, el campo puede convertirse en selector con opción «Otro». El dominio del correo no se almacena en otro campo.

---

## 16. Mejora visual de la conversación (26/11/2026)

### 16.1 Cambios

- **Tipografía global C.O.S.E. +2,5 px** en `atenciones-cose.css` (118 reglas): cuerpo de mensaje 15 px, base 13,5 px, etiquetas 11–12 px. No se modificaron los anchos de bandeja/panel.
- **HTML saneado por defecto** en artículos `content_type=text/html`: nueva función pura `htmlSeguro()` en `atencionesDominio.ts` con lista blanca de etiquetas, sin atributos `on*`, sin `javascript:`, sin `iframe/script/style` y con imágenes remotas sustituidas por «Imagen externa bloqueada». Botón «Ver texto» / «Ver HTML» por mensaje; `text/plain` sigue en texto plano.
- **Miniaturas de adjuntos raster**: `png`, `jpg`, `jpeg`, `gif` y `webp` se muestran como imagen inline (máx. 220×120 px, `loading="lazy"`) usando `/api/v1/ticket_attachment/:ticket/:article/:id`; clic abre la imagen completa. SVG queda excluido; el resto sigue como enlace.
- Se normalizaron tres reglas de color preexistentes para dejar `stylelint` limpio.

### 16.2 Verificación

- **67/67 pruebas** en `cose-atenciones` (7 nuevas: saneado HTML, estilos inline seguros y detección de imagen raster).
- `oxlint`: 0 errores; `stylelint` del tema: 0 errores; type-check dirigido al módulo: 0 errores en archivos C.O.S.E. (quedan los 2 diagnósticos de `shared/` por falta de `@types/node`).
- Módulos servidos por Vite compilados: el componente contiene `vista-previa`, `msg-toggle` y `htmlSeguro`; CSS con las nuevas reglas.
- **Pendiente:** la comprobación visual final en navegador quedó bloqueada por el entorno: tras el reinicio del servidor la SPA queda en «Loading failed» y el navegador devuelve 400 en `/api/v1/users/me`, mientras `curl` contra el mismo servidor responde 200. No es un error de código; requiere repetir la revisión con el navegador reconnectado.

### 16.3 Ajuste tras la revisión del 26/11

El primer render se veía como una rejilla porque el correo de GitHub usa tablas anidadas y el CSS global ponía borde y padding a cada celda, mientras el saneado eliminaba los estilos inline del propio correo. Se corrigió:

- `htmlSeguro()` conserva estilos inline **presentacionales** (colores, padding, bordes, anchos, alineación) con lista blanca y rechaza `url()`, `expression`, `behavior`, posicionamiento y cualquier propiedad no permitida.
- Se conservan atributos de maquetación seguros (`align`, `valign`, `cellpadding`, `cellspacing`, `width`, `colspan`, `rowspan`, `bgcolor`).
- `href` inseguro no se restaura (`javascript:` queda fuera).
- El CSS de `td/th` ya no dibuja bordes ni padding globales; solo aplican los estilos inline del correo.

### 16.4 Límite

Es presentación en la vista C.O.S.E.; no modifica artículos guardados ni el núcleo de Zammad. El saneado es de lista blanca y no valida la intención del correo original.
