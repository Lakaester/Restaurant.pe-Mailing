# ENTREGA PARA PRESENTACIÓN — ZAMMAD C.O.S.E.

**Fecha:** 18/11/2026
**Repositorio:** `/home/acast/mailing` (WSL), rama `main`, HEAD `80e0f313`, sin commits.
**Versión:** candidata presentable. No se declara reemplazo productivo de Zendesk.

---

## 1. Qué se transformó

| Elemento | Antes | Ahora |
|---|---|---|
| Identidad global | Temas C.O.S.E. solo como variables de color | Paleta naranja/charcoal aplicada a enlaces, encabezados, tablas, botones y selección en las tres capas (Vue desktop, Vue mobile y frontend clásico/login) |
| Barra lateral | Logo de Zammad | Marca de texto **C.O.S.E.** en la cabecera de la barra lateral, con borde naranja; elemento activo en naranja |
| Pantalla de entrada | Dashboard de Zammad | `Atenciones` registrada como alias `/` de la ruta Vue, antes del dashboard en el orden del glob |
| Navegación | Solo entradas nativas | **Atenciones** y **SLA** como entradas principales C.O.S.E.; SLA muestra estado honesto de integración pendiente |
| Bandeja | Tope fijo de 200 tickets | Paginación real (`page`/`per_page`) y «Cargar más» |
| Clasificación | Solo `value` del `tree_select` (ambiguo en 3 casos) | Par completo: hoja en `categoria_subcategoria` + categoría en `cose_categoria` |
| Dominio | Solo lectura | Campo editable y persistente en `dominio` |
| Historial | Pestaña vacía por contrato incorrecto | Lee `{history, assets}` y muestra los 17 eventos del ticket de prueba |
| Layout de Atenciones | Se apilaba por debajo de 1100 px | Tres columnas simultáneas hasta 700 px; por debajo, apilado |
| Correo | Envío directo | Barrera de salida: deshabilitado salvo `VITE_COSE_ENVIO_CORREO=habilitado` |

### Archivos nuevos o modificados en esta entrega

- `app/frontend/apps/desktop/pages/cose-atenciones/routes.ts` — alias `/` y navegación principal.
- `app/frontend/apps/desktop/pages/cose-atenciones/views/CoseAtencionesView.vue` — columnas y ancho del panel.
- `app/frontend/apps/desktop/pages/cose-sla/{routes.ts,views/CoseSlaView.vue}` — entrada SLA honesta.
- `app/frontend/apps/desktop/styles/custom/99-cose-theme.css` — identidad global del shell.
- `app/frontend/apps/mobile/styles/custom/99-cose-theme.css` — identidad global móvil.
- `app/assets/stylesheets/custom/99-cose-theme.css` — login y frontend clásico.

No se modificaron los 58 archivos de `docs/captures/`, `CategoryData.ts`, la fuente oficial del catálogo, las técnicas del motor SLA ni la base empresarial.

---

## 2. Qué funciona (evidencia previa, verificada el 17/11)

- Bandeja con tickets reales: `total_count=4`, búsqueda por término (`recap` → 91009).
- Selección de ticket, conversación con artículos originales y adjunto descargable (`message.html`, 34.844 bytes, HTTP 200).
- Asignación, dominio, clasificación y reclasificación del par ambiguo, nota interna, cambio de estado, resolución e historial: todos con respuesta de Zammad y persistencia comprobada en la API.
- Pestaña «Responder por correo» bloqueada; botón deshabilitado; **ningún correo enviado**.
- Pruebas: Vitest 20/20 + 3/3; `tsc --strict` y `vue-tsc` dirigido sin errores.
- Cambios de esta entrega: `vue-tsc` dirigido a `cose-atenciones` + `cose-sla` → **0 errores**; ambos módulos presentes en el router servido por Vite.

**Verificación visual de esta entrega global: realizada en navegador.** `/desktop/` abre Atenciones; la barra lateral muestra la marca C.O.S.E. y las entradas Atenciones/SLA; SLA muestra su estado honesto; con 708 px de ancho las tres columnas están simultáneas (190/242/220 px) y la conversación, el adjunto y la clasificación son visibles. No se pudo capturar pantalla porque la ventana de escritorio no estaba visible para la herramienta; la evidencia es geometría, estilos computados y texto del DOM. Detalle en `VALIDACION_FUNCIONAL_ATENCIONES_COSE.md`.

---

## 3. Cómo iniciar y URL exacta

```bash
cd /home/acast/mailing
bundle exec script/rails server -b 127.0.0.1 -p 3000
bundle exec script/vite-server.rb dev
bundle exec script/websocket-server.rb -b 127.0.0.1 -p 6042 start
bundle exec script/background-worker.rb start
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/   # debe dar 200
```

- **Acceso:** `http://localhost:3000/`
- **Atenciones directo:** `http://localhost:3000/desktop/cose/atenciones`
- **SLA:** `http://localhost:3000/desktop/cose/sla`
- **Nota:** `/cose/atenciones` sin el prefijo `/desktop` devuelve 404; Rails solo sirve el frontend Vue bajo `/desktop/*`.

El entorno ya tenía los servicios activos; no hace falta reiniciarlos para la presentación. Si se crean carpetas nuevas de páginas con Vite ya encendido, basta con tocar `app/frontend/apps/desktop/router/index.ts` para que reindexe el glob de rutas.

**Usuario de demostración:** `vcastagnino@restaurant.pe` (agente con rol Admin). Su contraseña no se comparte ni se guarda en este repositorio: debe introducirla quien presenta la sesión.

---

## 4. Guion de presentación (10–12 minutos)

1. **Identidad (1 min).** Abrir `http://localhost:3000/`, iniciar sesión y mostrar la barra lateral con la marca C.O.S.E., el naranja institucional y la entrada «Atenciones» como pantalla de entrada.
2. **Bandeja (2 min).** Mostrar los 4 tickets reales, contadores por estado, chips «Todas / Abiertas / Pendientes / Cerradas», filtro de canal y «Asignadas a mí». Escribir `recap` en el buscador y explicar que el filtrado es local sobre la página cargada.
3. **Abrir una atención (1 min).** Seleccionar un ticket de prueba verificado (no asumir el estado del #91009). Mostrar las tres columnas simultáneas.
4. **Conversación y adjuntos (2 min).** Recorrer los artículos originales de Zammad, abrir `message.html` desde el enlace nativo y explicar que el cuerpo HTML se sanea antes de mostrarse.
5. **Panel operativo (2 min).** Editar el dominio y guardarlo; elegir una categoría y subcategoría del catálogo oficial, guardar y mostrar que reaparece el par completo. Mencionar los tres valores duplicados resueltos con `cose_categoria`.
6. **Acciones (2 min).** Asignar a mí, agregar nota interna, cambiar estado, resolver. Señalar el mensaje de confirmación y el historial con cada cambio.
7. **Correo (2 min).** Mostrar el compositor: destinatario real, «+ Añadir copia», «Adjuntar archivo» (probar un PNG y un `.pfx`) y chip de dominio editable. Explicar que el envío real está tras `VITE_COSE_ENVIO_CORREO=habilitado` y que en la demo **no se envía**. Ver §10.
8. **Cierre (1 min).** Abrir «Configuración» y una pantalla administrativa nativa para demostrar que siguen funcionando con la identidad C.O.S.E.

**Escenario seguro:** usar solo tickets de prueba ya existentes y verificar su estado antes de modificarlos. No enviar correos. No usar datos de clientes reales como escenario.

---

## 5. Qué queda pendiente

| Pendiente | Impacto |
|---|---|
| Envío con buzón aislado y cliente real | **Actualizado 25/11:** envío real verificado con la cuenta propia (§10). Falta probar con buzón aislado y un cliente controlado |
| Captura de pantalla de la versión final | La herramienta no pudo capturar porque la ventana de escritorio no estaba visible; se sustituye por evidencia geométrica y de DOM |
| Comparación con la captura original de C.O.S.E. | El archivo indicado no existe en el entorno; no se afirma similitud píxel a píxel |
| Permisos con usuario sin `ticket.agent` | No probado; la API debe rechazar, no solo ocultar |
| `vue-tsc` completo y build de producción | Agotaron memoria/ no ejecutados; no son bloqueantes para la demostración local |
| «Cargar más» con más de 25 tickets | Implementado; el entorno solo tiene 4 |
| Asignar a otro agente desde la UI | Falta; la API lo soporta |

---

## 6. Riesgos conocidos

- La máquina virtual tiene 2 vCPU y ~2,9 GB, con 1,3–1,7 GB disponibles en reposo. Ejecutar builds o pruebas pesadas en paralelo puede provocar otro OOM y terminar puma/websocket/worker. Si ocurre, restaurar con los comandos del §3.
- Existe un campo nuevo en la base local de desarrollo (`cose_categoria`, ObjectManager id 62) y datos de prueba en el ticket #91009. No es un cambio productivo.
- La ruta raíz `/` la disputan tres módulos (Atenciones, Dashboard y el overview nativo en DEV). **Verificado:** Atenciones gana la precedencia y `/desktop/` abre su bandeja.
- La carga directa de URLs `/desktop/...` en pestañas nuevas puede quedarse en «Loading failed» o «Loading…» sin error de consola. Diagnóstico del 20/11: no es la ruta (responde 200), sino el proxy de Rails hacia Vite con 2 vCPU; las peticiones de módulos llegaron a 132 s. Para la presentación, entrar por `/desktop/` con el entorno ya caliente.
- Las reglas globales de CSS son de presentación; no ocultan funcionalidades nativas. Si una regla afecta a una pantalla administrativa, retirar solo esa regla del bloque 7 del tema.
- `stylelint` del tema quedó corregido en la revisión del 20/11 (rgba legado y orden de propiedades). ESLint y oxlint no reportan errores en los archivos C.O.S.E.

---

## 7. Preparación para reemplazar Zendesk

No se realizará corte productivo. Antes de proponerlo:

1. Completar la matriz de paridad funcional (Atenciones vs. Zendesk) con evidencia de cada operación.
2. Validar correo real con buzón aislado y confirmar entrega y reconstructibilidad del hilo.
3. Probar permisos por rol y auditoría de las operaciones sensibles.
4. Definir migración de tickets y adjuntos sin escrituras simultáneas sobre el mismo ticket.
5. Documentar reversión: la pantalla se retira borrando `pages/cose-atenciones/` y `pages/cose-sla/`; el campo `cose_categoria` se elimina con la API de ObjectManager.
6. Obtener aceptación formal de los asesores sobre la interfaz y los plazos SLA.

---

## 8. Estado Git al 20/11/2026

```
rama: cose/personalizaciones
HEAD: 27d33095 (idéntico a github/cose/personalizaciones)
remoto: https://github.com/Lakaester/Restaurant.pe-Mailing.git (privado)
estado: árbol limpio, 0 archivos modificados o sin versionar
```

Todo el trabajo está versionado y publicado: módulo `pages/cose-atenciones/`, `pages/cose-sla/`, los tres CSS `99-cose-theme.css`, la capa `build/addonWeave/` con sus reglas y pruebas, la cabecera `CoseHeader.vue` y la documentación de `docs/atenciones-zammad/`. Las capturas y los respaldos `.orig` están ignorados por Git.

Rama base `main` en `80e0f313` (Zammad 7.2.3). Remoto `origin` apunta a la copia Windows `/mnt/c/dev/mailing` con push deshabilitado; `upstream` es solo lectura.

## 9. Actualización de estado al 20/11/2026

- **Publicado** en repositorio privado; CI ligero en `.github/workflows/cose-ci.yml`.
- **Shell C.O.S.E.**: cabecera con marca, indicadores reales, usuario y barra de módulos propia (Atenciones, SLA, Visión general, Base de conocimiento), aplicada mediante el *addon weave* sin editar el núcleo.
- **Layout corregido**: columnas con scroll interno real (antes el contenido se recortaba) y panel operativo apilado en anchos estrechos.
- **Pruebas: 29/29** (20 dominio, 3 barrera de correo, 6 *weave*); ESLint/oxlint limpios en los archivos C.O.S.E.
- **Riesgo de presentación**: con 2 vCPU el grafo de módulos de Vite tarda más de dos minutos y la SPA puede quedarse en «Loading…»; el servidor responde 200. Ensayar la presentación con 4 vCPU/6–8 GB o con build de producción.
- **Brechas**: siguen sin implementarse Copiloto, Cliente 360, Diagnóstico FE, Centro de resolución, workspaces por categoría, motor de prioridad, recomendaciones/progreso, asignación a otro agente, métricas SLA y envío real de correo.

---

## 10. Actualización al 25/11/2026 — estado presentable con envío verificado

Esta sección reemplaza, para la demo, lo dicho en §1 y §4 sobre navegación y correo.

### 10.1 Qué cambió

| Elemento | Estado al 25/11 |
|---|---|
| Barra lateral nativa | **Oculta solo en Atenciones** (CSS `:has()` sobre `#primary-sidebar` y `#main-content[data-zammad-target='CoseAtenciones']`). El resto de rutas la conserva |
| Navegación | **Dos entradas: `Atenciones` y `Configuración`**. SLA, Visión general y Base de conocimiento ya no aparecen |
| Contadores | Cabecera y chips usan el mismo conteo (`15/0/10` medidos); antes discrepaban |
| Composer | Destinatario real, **+ Añadir copia (CC)**, **Adjuntar archivo** (imágenes, PDF, Office, ZIP, `.p12`/`.pfx`), chip de dominio editable |
| Envío | Funcional y verificado con `VITE_COSE_ENVIO_CORREO=habilitado`; aviso «Modo pruebas: envío real» |
| Notas internas | Admiten adjuntos igual que la respuesta, sin salir al cliente |
| Pruebas | **60/60** en `cose-atenciones`; `oxlint` 0 errores; type-check dirigido 0 errores en el módulo |

### 10.2 Evidencia del envío

- Ticket **#91040**, artículo **41**, `to=vcastagnino@restaurant.pe`, `cc=vcastagnino+prueba@restaurant.pe`.
- Adjuntos `captura-prueba.png` (`image/png`) y `certificado-prueba.pfx` (`application/x-pkcs12`).
- `delivery_status=success`, canal 4 (`Google::Account`); `.eml` almacenado con `Cc` y `multipart/mixed`.
- El buzón recibió el correo y Zammad lo reimportó (artículo 42), lo que confirma la entrega.
- Nota interna con `nota-interna.png` guardada y visible en el hilo.

### 10.3 Guion ajustado (10 min)

1. Abrir `http://localhost:3000/desktop/cose/atenciones` con sesión de agente.
2. Mostrar que **no hay barra lateral** y que la nav tiene solo Atenciones y Configuración; señalar los contadores `15/0/10` iguales a los chips.
3. Abrir la atención de prueba #91040 (no usar clientes reales).
4. En el compositor: escribir, añadir una copia, adjuntar un PNG y un `.pfx`, y editar el dominio. **No pulsar Enviar durante la demo** salvo que se avise y se use el buzón propio.
5. Mostrar la nota interna con adjunto ya guardada.
6. Cerrar con «Configuración» y una pantalla administrativa nativa.

### 10.4 Límites que deben decirse en voz alta

- Envío real solo a la cuenta propia en la prueba; no se ha probado con clientes.
- BCC no existe en el contrato de Zammad; solo CC.
- `vue-tsc` completo no corre por memoria (OOM); el dirigido al módulo sí pasa.
- Siguen fuera de alcance Copiloto, Cliente 360, Diagnóstico FE, SLA real, asignación a otro agente y build de producción.

---

## 11. Actualización al 25/11/2026 (segunda tanda) — cierre controlado

### 11.1 Reglas nuevas para la demo

- **No se puede responder por correo si la atención está cerrada.** La pestaña «Responder» muestra «cerrada» y Enviar queda inactivo. La nota interna sí sigue disponible.
- **Reabrir:** botón en la fila de acciones (junto a Asignar/Categorizar/Resolver), visible solo en cerradas; devuelve el ticket a `open`.
- **No se puede cerrar sin clasificar y vincular dominio.** «Resolver» sigue activo, pero si falta algo no cierra: muestra una guía con los faltantes y atajos a «Categorizar» y «Editar dominio».
- Se considera **categorizado** solo el par que guarda el botón «Categorizar» (categoría + subcategoría). El dominio debe estar guardado en el ticket; el inferido del correo no sirve.

### 11.2 Guion para demostrarlo (2 min)

1. Abrir el ticket de prueba 40: está abierto, sin clasificar y con dominio guardado.
2. Pulsar «Resolver» → aparece la guía de clasificación y el ticket sigue abierto.
3. Pulsar «Categorizar» desde la guía → elegir `OPERATIVO · Caída del servidor` → la guía desaparece.
4. Pulsar «Resolver» y confirmar → el ticket pasa a cerrado; el compositor muestra «Responder cerrada» y el botón «Reabrir».
5. Escribir texto y comprobar que Enviar no se habilita; cambiar a «Nota interna» y comprobar que sí.
6. Pulsar «Reabrir» → el ticket vuelve a abierto y la respuesta se habilita de nuevo.
7. **No enviar correos** durante la demostración.

Para el cierre se usó la confirmación del navegador; en la prueba automatizada se aceptó de forma programada.

### 11.3 Evidencia y pruebas

- Ticket 40: `open → closed → open`, con clasificación `OPERATIVO · caída_del_servidor` y dominio `restaurant.pe` persistidos.
- Ticket 39 (cerrado) verificado solo en lectura; no se modificó.
- `vitest`: **60/60** (5 archivos); `oxlint`: 0 errores; type-check dirigido al módulo: 0 errores.
- Detalle en `ENTREGA_ATENCIONES_COSE_ZAMMAD.md` §14 y `VALIDACION_FUNCIONAL_ATENCIONES_COSE.md` §14.

### 11.4 Qué decir en voz alta

- Las barreras viven en la vista C.O.S.E.; la API REST o la UI nativa de Zammad pueden seguir cerrando o respondiendo.
- No hay bloqueo en servidor ni mecanismo de Zammad modificado.
- Sigue pendiente el build de producción y la comparación píxel a píxel con la captura de referencia.

---

## 12. Actualización al 25/11/2026 (tercera tanda) — dominio de negocio

### 12.1 Observación del negocio

Un cliente puede escribir desde Gmail y pertenecer a `demo.restaurant.pe`. La vinculación de la atención debe hacerse con el **dominio de negocio dentro de restaurant.pe**, no con el dominio del correo. Antes, el dominio inferido del correo se mostraba como dominio del cliente y se aceptaba `gmail.com` como vínculo.

### 12.2 Comportamiento para la demo

- El dominio se escribe a mano con formato `<subdominio>.restaurant.pe` (ej. `demo.restaurant.pe`). La raíz `restaurant.pe` no sirve para cerrar.
- El dominio del remitente **no se muestra** y no interviene en la vinculación.
- «Resolver» exige clasificación y dominio de negocio válido; si falta, guía con atajos.
- Ticket 91007 (prueba): corregido de `gmail.com` a `demo.restaurant.pe`.

### 12.3 Guion breve

1. Abrir el ticket 40: con `restaurant.pe` (raíz), «Resolver» pide vincular un subdominio.
2. Intentar guardar `gmail.com`: la UI lo rechaza con el mensaje explicativo.
3. Guardar `demo.restaurant.pe`: chip actualizado, guía cerrada y aviso de confirmación.
4. Mostrar que en Cliente 360 solo figura «Dominio de negocio vinculado», sin dominio del correo.

### 12.4 Evidencia

- `vitest` **60/60**, `oxlint` sin errores, type-check dirigido limpio.
- Detalle en `ENTREGA_ATENCIONES_COSE_ZAMMAD.md` §15 y `VALIDACION_FUNCIONAL_ATENCIONES_COSE.md` §15.
- Sin catálogo oficial de subdominios: se acepta texto libre con sufijo `.restaurant.pe`.

---

## 13. Actualización al 26/11/2026 — visualización

### 13.1 Para mostrar en la demo

- Letras más grandes en toda la vista C.O.S.E. (+2,5 px; cuerpo del mensaje a 15 px).
- Los correos HTML se ven con su formato desde el primer momento; botón «Ver texto» para alternar. El HTML se sanea: sin scripts, sin estilos peligrosos, sin imágenes externas (se sustituyen por «Imagen externa bloqueada»).
- Los adjuntos PNG/JPG/GIF/WebP aparecen como miniaturas debajo del mensaje; clic para abrir la imagen completa. El resto sigue como enlace.

### 13.2 Guion añadido

1. Abrir el ticket 7 (el del screenshot): mostrar el texto ampliado y la miniatura del PNG.
2. En un correo `text/html`, pulsar «Ver texto» y luego «Ver HTML» para mostrar ambos modos.
3. Explicar que no se cargan imágenes remotas del correo para evitar seguimiento.

### 13.3 Estado

`vitest` **67/67**, `oxlint` y `stylelint` sin errores, type-check dirigido limpio. Tras el screenshot del correo de GitHub se ajustó el saneado para conservar estilos inline seguros y evitar la rejilla de tablas. La comprobación visual final quedó pendiente por un problema de conexión del navegador con el servidor tras el reinicio (la SPA mostraba «Loading failed» mientras `curl` respondía 200); detalle en `VALIDACION_FUNCIONAL_ATENCIONES_COSE.md` §16.
