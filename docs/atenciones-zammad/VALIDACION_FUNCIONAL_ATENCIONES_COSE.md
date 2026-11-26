# VALIDACIÓN FUNCIONAL — Atenciones C.O.S.E. sobre Zammad 7.2.3

**Fecha:** 17/11/2026
**Repositorio:** `/home/acast/mailing`, rama `main`, HEAD `80e0f313`.
**Sesión usada:** agente `vcastagnino@restaurant.pe` (id 5, roles Admin + Agent), CSRF de la página, sin credenciales escritas en archivos ni en comandos.
**Datos de prueba:** ticket **#91009** ("Your meeting recap - Capacitación FE - RD", cliente `<correo-cliente-externo>`, grupo Soporte Especializado).
**Estado:** **versión candidata verificada y con envío real demostrado (25/11)**. Flujo bandeja → abrir → conversar → adjunto → asignar → dominio → clasificar → nota → estado → resolver **demostrado y persistido**, además de las reglas de cierre/respuesta (§14). No se declara plataforma terminada.

---

## 1. Estado de arranque

### Antes de la validación

| Servicio | Estado observado |
|---|---|
| puma (Rails, `127.0.0.1:3000`) | Activo desde hacía 11 h |
| Vite (`127.0.0.1:3036`) | Activo |
| PostgreSQL 16 y Redis | Activos |
| background-worker, websocket (`6042`) | Activos |
| Memoria | 2,9 GB totales, ~562 MB disponibles, 1,5 GB swap libre |

No fue necesario iniciar Zammad: **ya estaba corriendo**.

### Incidente y restauración

Al ejecutar la migración del campo de ObjectManager (ver §3), el kernel mató **puma, websocket y background-worker** por falta de memoria (`dmesg`: OOM). Vite, PostgreSQL y Redis sobrevivieron. Se restauraron los tres procesos con los comandos de `Procfile.dev`, usando el Ruby correcto de rbenv (un primer intento con `bash -c` resolvió al Ruby de Windows y falló; se corrigió con `bash -lc`):

```bash
cd /home/acast/mailing
bundle exec script/rails server -b 127.0.0.1 -p 3000
bundle exec script/websocket-server.rb -b 127.0.0.1 -p 6042 start
bundle exec script/background-worker.rb start
```

**Estado final verificado:** los cuatro procesos activos, `GET /` → **HTTP 200**. No se cambió configuración de ningún servicio.

### Acceso correcto

- `http://localhost:3000/cose/atenciones` → **404**. Rails solo sirve el frontend Vue bajo `/desktop/*` (`config/routes/desktop.rb`).
- `http://localhost:3000/desktop/cose/atenciones` → **pantalla Atenciones** (título "C.O.S.E - Atenciones").

El primer `404` no era un fallo de la ruta Vue: el glob de `routes.ts` se reindexó al tocar `app/frontend/apps/desktop/router/index.ts`; el módulo `cose-atenciones/routes.ts` aparece hoy en el router transformado por Vite.

---

## 2. Cambios aplicados en esta fase

| Archivo | Cambio | Motivo |
|---|---|---|
| `services/atencionesApi.ts` | Búsqueda con `page`, `per_page`, `with_total_count`; `clasificarTicket` escribe la hoja **y** la categoría; `registrarDominio`; `historialTicket` desenvuelve `{history, assets}` | Paginación real, par reconstruible, dominio editable, historial roto |
| `composables/useAtenciones.ts` | Estado de paginación (`cargarMas`), `clasificar`, `guardarDominio`, barrera de envío | Funcionalidad y seguridad |
| `views/CoseAtencionesView.vue` | Footer «Cargar más», editor de dominio, visualización del par categoría+subcategoría, pestaña «Responder por correo» bloqueada por defecto | Interfaz operativa |
| `services/atencionesDominio.ts` | `normalizarDominio`, `nombreDeSubcategoria`, `hayPaginaSiguiente` | Reglas puras nuevas |
| `services/politicaEnvio.ts` | **Nuevo**. Barrera de salida de correo | Evitar envíos reales durante pruebas |
| `services/__tests__/*.spec.ts` | 23 pruebas (20 + 3) | Regresión |

### Cambio de esquema (base local de desarrollo)

- Se verificó primero que **`cose_categoria` no existía**.
- `categoria_subcategoria` **ya existía**: `tree_select` con 13 categorías y 65 hojas, idéntico al catálogo oficial; `dominio` ya existía como `input`. Por eso **no se crearon esos dos campos**.
- Se creó `cose_categoria` (`input`, Texto, 255) vía `POST /api/v1/object_manager_attributes` → **201**, id **62**.
- Se aplicó con `POST /api/v1/object_manager_attributes_execute_migrations` → **200**, `to_migrate: false`, columna visible en `GET /tickets/:id?expand=true`.
- La fuente original del catálogo (`catalogo-oficial.json`) **no se modificó**.

---

## 3. Errores encontrados y corregidos

| # | Error | Causa | Corrección | Estado |
|---|---|---|---|---|
| 1 | `404` en `/cose/atenciones` | Rails no tiene catch-all; solo `/desktop/*path` | Usar `/desktop/cose/atenciones` y documentarlo | Corregido (documentación + ruta verificada) |
| 2 | Pestaña Historial vacía | `/ticket_history/:id` devuelve `{history, assets}`, no un array | `historialTicket` desenvuelve `history` | Corregido y verificado en UI: 17 entradas visibles |
| 3 | Pérdida de categoría en 3 valores repetidos | El `tree_select` guarda solo la hoja | Campo `cose_categoria` escrito en cada clasificación | Corregido y verificado en UI + API |
| 4 | Dominio solo de lectura | No había control de edición | Input + `Guardar dominio` con normalización | Corregido y verificado |
| 5 | Bandeja fija de 200 tickets | `per_page` sin paginación | `page`/`per_page` + «Cargar más» | Implementado; no ejercitado con >25 tickets |
| 6 | El glob de Vue no vio la carpeta nueva | Vite iniciado antes de crear los archivos | `touch` al router; el módulo ya aparece en el bundle | Corregido |
| 7 | OOM de puma/websocket/worker | Presión de memoria al migrar atributos | Restauración de los 3 procesos | Corregido; entorno estable |
| 8 | `vue-tsc` completo = OOM | Límite de memoria del contenedor | Type-check dirigido a los archivos nuevos | Verificado (0 errores); el global no es válido |

---

## 4. Pruebas ejecutadas

| Prueba | Comando | Resultado |
|---|---|---|
| Vitest — reglas de dominio | `pnpm test --run .../atencionesDominio.spec.ts` | **20/20 OK** |
| Vitest — barrera de correo | `pnpm test --run .../politicaEnvio.spec.ts` | **3/3 OK** |
| Pruebas ligeras con `tsx` (copias en `%TEMP%`) | `tsx run.ts` | **22 OK, 0 fallos, 1 omitida** (el DOM ya se cubre con Vitest) |
| TypeScript estricto de servicios/API/catálogo | `tsc --noEmit --strict ...` | **0 errores** |
| Vue type-check dirigido | `vue-tsc --noEmit -p tsconfig.cose-check.json` | **0 errores**. Tsconfig temporal eliminado |
| Carga en navegador | pestaña en `/desktop/cose/atenciones` | 3 zonas, datos reales, **0 errores de consola** |
| API en vivo | `fetch` con sesión + CSRF | Ver §5 |
| `vue-tsc` de todo el proyecto | `pnpm lint:ts` | **NOT_RUN** por OOM del proceso (no por errores de código) |
| Build de producción | — | **NOT_RUN** |
| Permisos con usuario sin `ticket.agent` | — | **NOT_RUN** (no hay segunda sesión) |

No se ejecutaron pruebas pesadas en paralelo. No se envió ningún correo.

---

## 5. Resultado de cada operación

### Por API (Zammad en vivo)

| Operación | Verificación | Persistencia comprobada |
|---|---|---|
| Bandeja `GET /tickets/search?query=*&page=1&per_page=25&with_total_count=true` | HTTP 200, `total=4`, ids `[9,8,7,1]` | — |
| Búsqueda por término `query=recap` | HTTP 200, `total=1`, ticket 91009 | — |
| Página 2 `page=2` | HTTP 200, sin filas (solo hay 4 tickets) | — |
| Selección `GET /tickets/9?expand=true` | HTTP 200, numero 91009, estado `new`, grupo Soporte Especializado | — |
| Lectura de artículos `GET /ticket_articles/by_ticket/9` | HTTP 200, 1 artículo tipo `email` | — |
| Adjunto `/ticket_attachment/9/7/35` | **HTTP 200**, `message.html`, **34.844 bytes** | — |
| Asignación `PUT owner_id=5` | HTTP 200 | `owner_id=5`, propietario `vcastagnino@restaurant.pe` |
| Dominio `PUT dominio=<dominio-cliente-externo>` | HTTP 200 | `dominio=<dominio-cliente-externo>` |
| Clasificación ambigua `PUT redes_y_conexiones` + `cose_categoria=SERVIDOR` | HTTP 200 | Ambos campos guardados |
| Nota interna `POST /ticket_articles` (`note`, `internal=true`) | **HTTP 201**, id 8 | Artículos de 1 a 2 |
| Cambio de estado `state_id=2` | HTTP 200 | `state=open` |
| Resolución `state_id=4` | HTTP 200 | `state=closed` |
| Historial `GET /ticket_history/9` | HTTP 200, **17 entradas** | Incluye `dominio`, `categoria_subcategoria`, `cose_categoria`, `state new→open→closed` |

### Desde la interfaz (mismos datos, acciones de usuario)

| Acción UI | Confirmación en pantalla | Verificación posterior en API |
|---|---|---|
| Cargar bandeja | "4 de 4", chips Todas 4 / Abiertas 3 / Cerradas 1 | `total_count=4` |
| Seleccionar #91009 | Conversación, cabecera, adjunto `message.html`, barra de acciones | URL `/desktop/cose/atenciones/9` |
| Pestaña Historial | 17 entradas con fechas y cambios | Historial del ticket |
| Reclasificar a `OPERATIVO · Caída del servidor` | "Clasificación confirmado por Zammad", vigente actualizado | `categoria_subcategoria=caída_del_servidor`, `cose_categoria=OPERATIVO` |
| Guardar dominio `prueba.restaurant.pe` | "Dominio confirmado por Zammad" | `dominio=prueba.restaurant.pe` |
| Guardar nota desde el compositor | "Nota interna guardada confirmado por Zammad" | 3 artículos, 2 notas internas, texto persistido |

Las acciones solo muestran éxito tras la respuesta HTTP de Zammad. No se encontraron botones principales sin acción dentro del flujo probado.

### Captura

- `docs/atenciones-zammad/evidencias/01-bandeja-inicial.jpeg` — bandeja cargada con 4 tickets, contadores y filtros, vista sin seleccionar.
- No se pudo tomar una segunda captura con el ticket abierto: la API de captura del navegador informó que la ventana de escritorio no estaba visible. El estado con ticket abierto se verificó por DOM y se transcribe arriba; **no hay captura de ese estado**.

---

## 6. Seguridad del correo

- `services/politicaEnvio.ts` implementa la barrera. Valor por defecto: **`bloqueado`**. Solo se habilita con `VITE_COSE_ENVIO_CORREO=habilitado` (exacto, sin distinción de mayúsculas).
- En la UI, la pestaña «Responder por correo» muestra **«bloqueado»** y el botón «Enviar respuesta» queda deshabilitado; el mensaje indica el motivo y ofrece «Nota interna».
- `decidirEnvio` también exige destinatario y texto antes de permitir el envío.
- **Estado al 17/11:** no se realizó ningún envío; los artículos creados eran `type=note`. **Actualizado el 25/11:** se ejecutó una prueba real controlada con la variable habilitada (ticket 40). Ver §13. La barrera sigue siendo el valor por defecto.
- Para habilitar envíos más adelante, hace falta: (1) canal o buzón aislado de pruebas, (2) verificar que el destinatario es controlado, (3) fijar la variable de entorno, (4) ejecutar una sola prueba y confirmar el artículo creado. Hasta entonces la barrera permanece activa.

---

## 7. Brechas restantes

| Brecha | Detalle |
|---|---|
| Diseño responsive | Con el viewport disponible (~745 px) Zammad avisa "The desktop layout works best on wider screens" y el layout se apila: no se verificaron las tres columnas simultáneas a anchura de escritorio. La captura evidencia este estado |
| Referencia visual | `/mnt/data/image(20261117-212844).png` no existe; no hay comparación píxel a píxel con C.O.S.E. Atenciones |
| Envío de correo | Bloqueado y sin probar. Requiere canal aislado |
| Permisos | No probado con un usuario sin `ticket.agent` |
| Búsqueda | El filtro de texto es local sobre la página cargada; la API soporta `query`, pero la UI no lo envía |
| Paginación | Implementada con `page`/`per_page` y «Cargar más»; no ejercitada con más de 25 tickets (el entorno solo tiene 4) |
| Asignación | Solo «Asignar a mí»; falta asignar a otro agente desde la UI |
| Historial y actividad | Listas crudas; algunos valores son IDs de `assets` sin resolver a nombre |
| Adjuntos | Descarga verificada; sin vista previa en la pantalla |
| SLA | Aviso honesto de integración pendiente, sin métricas inventadas |
| Identidad por defecto | Atenciones aparece en el menú; el inicio sigue siendo el dashboard de Zammad |
| Base de datos | Queda un campo nuevo (`cose_categoria`) y datos de prueba modificados en el ticket 91009 |
| Producción | No se hizo migración productiva ni corte de Zendesk |

---

## 8. Estado Git y reversión

```
rama: main
HEAD: 80e0f313
sin commits, sin push, sin reset, sin clean, sin stash
5 entradas sin versionar:
  ?? app/assets/stylesheets/custom/99-cose-theme.css
  ?? app/frontend/apps/desktop/pages/cose-atenciones/
  ?? app/frontend/apps/desktop/styles/custom/99-cose-theme.css
  ?? app/frontend/apps/mobile/styles/custom/99-cose-theme.css
  ?? docs/atenciones-zammad/
```

Los tres CSS y `docs/atenciones-zammad/` ya existían antes de esta fase. No se modificó `C:\dev\mailing`, `docs/captures/`, `CategoryData.ts`, la base empresarial ni el catálogo original.

**Reversión:** eliminar `app/frontend/apps/desktop/pages/cose-atenciones/` retira la ruta y la entrada de menú sin tocar el núcleo. Para retirar el esquema, borrar el atributo `cose_categoria` (id 62) con la API de ObjectManager y ejecutar las migraciones de atributos; antes conviene decidir el destino de los valores registrados. La reversión de los datos de prueba del ticket 91009 es manual y no se realizó.

---

## 9. Instrucciones para iniciar y usar

```bash
# 1) Servicios (si no están ya corriendo), desde /home/acast/mailing:
bundle exec script/rails server -b 127.0.0.1 -p 3000
bundle exec script/vite-server.rb dev
bundle exec script/websocket-server.rb -b 127.0.0.1 -p 6042 start
bundle exec script/background-worker.rb start

# 2) Verificar:
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/   # 200

# 3) Navegar, con sesión de agente:
http://localhost:3000/desktop/cose/atenciones
```

Si se crea la carpeta de páginas con Zammad apagado, no hace falta ningún paso extra. Si Zammad ya estaba encendido, tocar `app/frontend/apps/desktop/router/index.ts` fuerza a Vite a reindexar el glob de rutas.

Uso: elegir una atención en la bandeja → leer la conversación y el adjunto → en el panel, fijar dominio y clasificación → en la cabecera, asignar / cambiar estado / resolver → «Nota interna» para registrar trabajo sin enviar correo.

---

## 10. Conclusión

Se ha demostrado un **flujo operativo real de extremo a extremo** contra un Zammad 7.2.3 en ejecución, con persistencia comprobada en la API y confirmaciones visibles en la interfaz. La versión candidata cumple el circuito prioritario pedido (bandeja → abrir → responder/classificar → asignar → resolver), con la salvedad de que «responder por correo» está deliberadamente bloqueado por seguridad.

**No se declara la plataforma terminada.** Para la aceptación faltan: canal de correo aislado y prueba de envío, comparación visual con la captura de referencia, verificación de permisos y del diseño a tres columnas en pantalla ancha, y build/type-check completos con memoria suficiente.

---

## 11. Cambios globales del 18/11/2026 (estado de verificación)

Se añadió la transformación global de la identidad C.O.S.E. descrita en `ENTREGA_PRESENTACION_ZAMMAD_COSE.md`:

| Cambio | Verificación disponible | Estado |
|---|---|---|
| Alias `/` en `cose-atenciones/routes.ts` | Navegación a `/desktop/` → título **«C.O.S.E - Atenciones»** y bandeja real | **VERIFICADO en navegador** |
| Entrada SLA con pantalla honesta | Botón `aria-label="SLA"` en la barra lateral → ruta `/desktop/cose/sla`, título «C.O.S.E - SLA», texto «Integración pendiente» y sin métricas | **VERIFICADO en navegador** |
| Identidad en los tres themes CSS | Fondo de la barra lateral `rgb(63, 74, 78)`; `::after` del encabezado calculado como `"C.O.S.E."`; botones de navegación `Atenciones` y `SLA` presentes | **VERIFICADO en navegador** |
| Tres columnas hasta 700 px | A 708 px: bandeja x=56/190 px, conversación x=246/242 px, panel x=488/220 px, todas con y=0. Conversación, adjunto `message.html` y nota visibles | **VERIFICADO en navegador** |

**Notas de la verificación del 18/11:**

- La sesión expiró al iniciar; el primer intento de login del usuario devolvió 502 por timeout del proxy (30 s) con Rails caliente y 395 MB libres. Tras reintentar, la sesión quedó activa (API `/users/me` → 200).
- La carga directa de una URL `/desktop/...` en una pestaña recién abierta mostró intermitentemente «Loading failed, please try again later»; un recargado o la navegación SPA desde la barra lateral resolvió el ingreso. No se identificó un error de consola ni una petición fallida asociada. Es un riesgo conocido para la presentación: **entrar por `/desktop/` y navegar desde el menú**.
- No se pudo tomar una segunda captura: la API de captura informó que la ventana de escritorio no estaba visible. La verificación visual se hizo por geometría, estilos computados y texto del DOM.
- No se modificó el ticket #91009 en esta entrega; solo se abrió para leer. Su estado sigue `closed` con la clasificación `OPERATIVO · Caída del servidor`.
- Apareció un ticket nuevo #91010 en la bandeja (5 tickets en total); no fue creado ni modificado por esta implementación.

Las pruebas y la persistencia del flujo del 17/11 siguen siendo válidas: el cambio fue de presentación y rutas, sin tocar la lógica de negocio ni los contratos de API.

---

## 12. Verificación del 20/11/2026 (shell, layout y pruebas)

| Verificación | Resultado | Evidencia |
|---|---|---|
| Suite C.O.S.E. completa | **29/29 aprobadas** (20 dominio + 3 barrera de correo + 6 *weave*) | `vitest run app/frontend/apps/desktop/pages/cose-atenciones app/frontend/apps/desktop/components/layout/cose` |
| Parches al núcleo | Aplicados en build, archivos del núcleo sin modificar | `build/addonWeave/` y `cose-layout.weave.spec.ts` |
| Layout a tres columnas | 225 / 210 / 297 / 210 px a 942 px de ancho | Geometría en navegador |
| Scroll interno por columna | `hilo` 1198/24 y lista 2746/99 (scrollHeight/clientHeight) | Medición en navegador |
| Panel estrecho | Campos apilados por debajo de 320 px | Inspección visual |
| Cabecera y navegación | Marca, 21/0/9, usuario, salir y cuatro módulos con estado activo | Navegador y DOM |
| Rutas por HTTP | `/desktop/` 200 (6,3 s), `/desktop/cose/sla` 200 (0,5 s), login 200 (8,3 s) | `curl` tras reinicio limpio |
| Navegador con SPA cargada | **No verificable en este equipo** | Ver nota siguiente |

**Nota sobre el navegador (bloqueo de entorno, no de código).** Tras un reinicio limpio de WSL, la pestaña de `/desktop/cose/sla` quedó en «Loading…» mientras el servidor devolvía 200. La captura de red mostró 100 peticiones de módulos Vite completadas con códigos 200 pero con duraciones de hasta 132 s cada una, y carga del sistema de 4,5 sobre 2 vCPU. El proxy de Rails hacia Vite es el cuello de botella con este hardware. No se observó ningún error de consola ni una petición fallida asociada a la ruta SLA. Para repetir la verificación visual hacen falta más CPU/memoria o un build de producción.

**Estado Git al cerrar esta verificación:** rama `cose/personalizaciones`, HEAD `27d33095`, árbol limpio, rama publicada en el remoto privado `github`. No se hizo commit ni push durante las pruebas.

---

## 13. Verificación del 25/11/2026 — shell, compositor y envío real

Esta verificación cierra los bloqueantes reportados: barra lateral nativa, navegación, campo de respuesta, adjuntos (incluidos `.p12`/`.pfx`), copias (CC) y dominio manual. Se hizo sobre WSL reiniciado y servicios levantados de nuevo con `VITE_COSE_ENVIO_CORREO=habilitado`.

### 13.1 Servicios y build

| Comprobación | Resultado |
|---|---|
| puma `:3000`, Vite, websocket `:6042`, background worker | Activos (PID 459 / 538 / 540 / 542) |
| `VITE_COSE_ENVIO_CORREO=habilitado` en el proceso de Vite | Confirmado en `/proc/538/environ`; el valor aparece inlineado en el módulo de la vista |
| `GET /` y `/desktop/cose/atenciones` | HTTP 200 |
| Módulos Vite | vista 20 384 B, `adjuntosCose.ts` 13 145 B, CSS 39 294 B; sin errores en el log |

### 13.2 Shell y navegación (navegador, 702 px)

| Comprobación | Resultado |
|---|---|
| Barra lateral nativa | `display:none`, ancho 0; rejilla a `702px` |
| Navegación | `["Atenciones", "Configuración"]` |
| Contadores | Cabecera `15/0/10` = chips `Abiertas 15 / Pendientes 0 / Cerradas 10` |
| Aviso de viewport | Zammad muestra el aviso de pantalla estrecha; no impide operar |

### 13.3 Compositor

Ticket de prueba **#91040** (id 40), cliente `vcastagnino@restaurant.pe`:

| Acción | Resultado observado |
|---|---|
| Abrir ticket | Asunto, cliente, dominio `restaurant.pe`, badge `Correo` |
| Añadir CC | Chip `vcastagnino+prueba@restaurant.pe` |
| Adjuntar | `captura-prueba.png` (70 B) y `certificado-prueba.pfx` (64 B); contador `2/10` |
| Guardar dominio | «Dominio confirmado por Zammad»; el editor se cierra y el chip queda en `restaurant.pe` |
| Botón Enviar | Deshabilitado solo con texto vacío; se habilita al escribir |

### 13.4 Envío real y persistencia

| Comprobación | Resultado |
|---|---|
| Confirmación UI | «Respuesta enviada por correo confirmado por Zammad» |
| Artículo | id **41**, `type=email`, `sender=Agent`, `internal=false`, asunto `PRUEBA C.O.S.E. — no responder` |
| `to` / `cc` | `vcastagnino@restaurant.pe` / `vcastagnino+prueba@restaurant.pe` |
| Adjuntos | `captura-prueba.png` (`image/png`), `certificado-prueba.pfx` (`application/x-pkcs12`) |
| Entrega | `delivery_status="success"`, canal 4 (`Google::Account`), `delivery_retry=1` |
| `.eml` almacenado | `ticket-91040-41.eml` (1818 B): `To`, `Cc`, `MIME-Version: 1.0`, `multipart/mixed`, ambos `filename` y MIME |
| Retorno | El buzón recibió el correo y Zammad lo importó como artículo 42, prueba de entrega efectiva |
| Nota interna con adjunto | Artículo `type=note`, `internal=true`, con `nota-interna.png`; renderizada como nota |

El correo se envió **solo a la propia cuenta del solicitante** y con asunto que pide no responder. No se usó un cliente real.

### 13.5 Pruebas y lint

| Comprobación | Comando | Resultado |
|---|---|---|
| Vitest del módulo | `vitest run app/frontend/apps/desktop/pages/cose-atenciones` | **60/60** en 5 archivos |
| Lint | `oxlint` sobre `cose-atenciones` + `layout/cose` + CSS | **0 errores, 0 avisos** (28 archivos) |
| Type-check | `vue-tsc --noEmit` | Completo: **OOM** a 1,5 GB (entorno de 2,9 GB). Dirigido a `cose-atenciones` + `layout/cose`: **0 errores**; restan 2 diagnósticos preexistentes en `shared/plugins/directives/tooltip` por falta de `@types/node` |

### 13.6 Límites

- Verificación visual a 702 px; falta repetirla a 1366 px.
- BCC no existe en el contrato de `ticket_articles`; solo CC.
- Asignar a otro agente, Copiloto, Cliente 360, Diagnóstico FE, SLA real y build de producción siguen pendientes.
- Los datos de prueba (ticket 40 y artículos 41–42) permanecen en la base local de desarrollo.

---

## 14. Verificación del 25/11/2026 (segunda tanda) — cierre y respuesta

### 14.1 Reglas comprobadas

| Regla | Implementación | Resultado |
|---|---|---|
| No responder si la atención está cerrada | `ticketCerrado` + `decidirEnvio({ ticketCerrado })` + `puedeEnviar` | Enviar deshabilitado con texto escrito; mensaje «La atención está cerrada. Reábala…» |
| Nota interna permitida en cerrada | `puedeEnviar` solo aplica la barrera al modo «respuesta» | «Guardar nota» habilitada con texto |
| Reabrir desde la fila de acciones | `reabrir()` → `PUT /tickets/:id` con el estado `open` | Ticket 40 volvió a `open`; aviso «Reapertura confirmado por Zammad» |
| No cerrar sin clasificar ni dominio | `cambiarEstado()` bloquea destinos cerrados con `faltantesCierre` | Resolver no llamó a la API; guía visible |
| Categorización exigida | `categoria_subcategoria` + `cose_categoria` | Ticket 40 tenía ambos vacíos → faltante «clasificacion» |
| Dominio exigido | `normalizarDominio(ticket.dominio)` | Ticket 40 tenía `restaurant.pe` guardado → sin faltante de dominio |

### 14.2 Pasos ejecutados (ticket 40)

1. Abrir `/desktop/cose/atenciones/40` con el ticket `open`, sin clasificar y con dominio guardado.
2. Pulsar «Resolver»: aparece la guía «No se puede cerrar todavía. Falta: Clasificar la atención (botón «Categorizar»)” y el ticket sigue `open`.
3. Pulsar «Categorizar» desde la guía: seleccionar `OPERATIVO` → `Caída del servidor` y guardar. API: `categoria_subcategoria=caída_del_servidor`, `cose_categoria=OPERATIVO`. La guía desaparece sola.
4. Pulsar «Resolver» y aceptar la confirmación (sobrescrita en la automatización): API `state_id=4` (`closed`). El compositor pasa a «Responder cerrada», oculta «Modo pruebas» y muestra «Reabrir».
5. Escribir texto en modo respuesta: Enviar sigue deshabilitado. Cambiar a «Nota interna»: «Guardar nota» habilitado.
6. Pulsar «Reabrir»: `state_id=2` (`open`), desaparece «Reabrir», reaparece «Modo pruebas» y Enviar se habilita con el texto previo.
7. Abrir el ticket **39** (ya cerrado) solo para leer: misma presentación; **no se modificó**.

### 14.3 Datos de estado usados

`GET /api/v1/ticket_states?expand=true` devuelve `state_type`: `new`, `open`, `pending reminder`, `closed`, `merged` y `pending action`. El detector considera cerrados `closed`, `merged` y `removed`, con fallback al nombre.

### 14.4 Pruebas automatizadas

- `vitest run app/frontend/apps/desktop/pages/cose-atenciones` → **60/60** (5 archivos). Nuevos casos: `decidirEnvio` con ticket cerrado, `esEstadoCerrado` por tipo y por nombre, `requisitosDeCierre` en cuatro combinaciones.
- `oxlint` sobre `cose-atenciones`, `layout/cose` y el tema → **0 errores, 0 avisos**.
- `vue-tsc` completo → OOM por memoria; dirigido al módulo → **0 errores en archivos C.O.S.E.** (quedan los 2 diagnósticos de `shared/plugins/directives/tooltip` por falta de `@types/node`).

### 14.5 Límites

- Estas barreras son de cliente (vista y composable). La API REST o la UI nativa pueden cerrar/respuesta igual.
- No se añadió bloqueo en servidor ni trigger de Zammad.
- No se envió correo en esta tanda; el ticket 40 quedó abierto y con la clasificación de prueba.

---

## 15. Verificación del 25/11/2026 (tercera tanda) — dominio de negocio

### 15.1 Corrección aplicada a datos de prueba

- Ticket **91007**: `dominio="gmail.com"` → `dominio="demo.restaurant.pe"`, con validación previa del número y del valor original. Autorizado porque son datos de prueba.

### 15.2 Regla verificada en navegador (ticket 40)

| Paso | Resultado |
|---|---|
| Ticket abierto, clasificado y con `dominio=restaurant.pe` | «Resolver» muestra la guía: «Vincular el dominio de negocio (subdominio de restaurant.pe)» |
| Guardar `gmail.com` desde el chip | Rechazado: «Dominio de negocio no válido… El correo del remitente no define el vínculo»; el editor permanece abierto |
| Guardar `demo.restaurant.pe` | Aviso «Dominio confirmado por Zammad»; chip `demo.restaurant.pe`; guía desaparece; API confirma `dominio=demo.restaurant.pe` |
| Dominio inferido del correo | Ya no se muestra: no aparece «Dominio del correo» en la interfaz |

### 15.3 Reglas puras cubiertas

- `dominioNegocioValido`: acepta `demo.restaurant.pe`, `cliente.restaurant.pe`, `uno.dos.restaurant.pe`; rechaza `restaurant.pe`, `gmail.com`, `demo.restaurant.com.pe`, `demo.restaurant.pe.mx` y valores nulos.
- `requisitosDeCierre`: `gmail.com` y la raíz `restaurant.pe` cuentan como faltante de dominio.

### 15.4 Calidad

- `vitest run app/frontend/apps/desktop/pages/cose-atenciones` → **66/66** (5 archivos; se retiraron las pruebas de `dominioDeCliente` y se añadieron las de dominio de negocio, saneado HTML e imágenes).
- `oxlint` → **0 errores, 0 avisos**.
- `vue-tsc` dirigido al módulo → **0 errores en archivos C.O.S.E.**
- No se envió correo ni se modificó ningún ticket de cliente real.

### 15.5 Alcance

Es texto libre con sufijo `.restaurant.pe`; no hay catálogo de subdominios conectado. El dominio del correo no se guarda en otro campo. El bloqueo sigue siendo de cliente (vista C.O.S.E.).

---

## 16. Verificación del 26/11/2026 — visualización

| Cambio | Comprobación automatizada |
|---|---|
| Tipografía +2,5 px | 118 reglas `font-size` del tema actualizadas; cuerpo 12,5 → 15 px, base 11 → 13,5 px |
| HTML saneado | 4 pruebas nuevas: conserva `p/b`, elimina `script/style`, rechaza `onclick` y `javascript:`, bloquea imágenes remotas, desenrolla etiquetas desconocidas |
| Miniaturas | 2 pruebas nuevas: reconoce PNG/JPG/JPEG/GIF/WebP; excluye SVG, HTML, PDF y PFX |
| Calidad | `vitest` **67/67**, `oxlint` 0 errores, `stylelint` 0 errores, type-check dirigido 0 errores en el módulo |

**Bloqueo de entorno para la revisión visual final:** tras el reinicio del servidor, la SPA queda en «Loading failed, please try again later» y una petición del navegador a `/api/v1/users/me` devuelve 400 sin cuerpo, mientras `curl` al mismo endpoint responde correctamente. Los módulos compilados por Vite contienen `msg-toggle`, `vista-previa` y `htmlSeguro`, pero **no se pudo confirmar en pantalla** el render ni la carga de la miniatura. Queda pendiente repetir esa comprobación con el navegador reconectado.

**Corrección tras el screenshot del ticket 91044:** el correo de GitHub se veía como una rejilla por el borde/padding global de `td/th` y porque el saneado eliminaba los estilos inline del correo. Se permitieron estilos presentacionales y atributos de maquetación bajo lista blanca, se reforzó el rechazo de `href` inseguro y se retiraron borde/padding globales de celdas. Nueva prueba: conserva `align`, `cellpadding`, `border` y `padding` inline, y rechaza `behavior:url(...)`.
