# Good King 0.9.45 · Retiro exclusivamente de ensayos

- Producción GOOD KING: después de delete de 12 UUID confirmados, 0 ventas, 0 líneas, 25 productos, 1 caja abierta con fondo Bs 50. No se modificó caja, catálogo, usuarios o permisos.
- Prueba de IndexedDB local: retira únicamente UUID de prueba y registros dependientes; conserva caja, otros pedidos y catálogo. Sin botón manual de sincronización, sin cambios en el controlador.

---

# Good King 0.9.44 · Sin falsa alarma de impresión

- Prueba física usuario 0.9.42 + GK Impresión 0.3.7: pedido 10 cliente huevo tradicional, QR, Gracias por su compra; cocina pedido 10; botón Seguir vendiendo. Sin FIN PEDIDO. Reportó aviso de apertura no confirmada aunque salió papel.
- Causa en código: timeout de visibilidad trataba ausencia de evento Android como error. Se verifica por prueba de protocolo que no aparece aviso ni reenvía al agotar el plazo, mantiene siguiente botón, pero resultado negativo explícito impide avanzar. No se toca APK ni base de datos.

---

# Good King 0.9.43 · Entrada sin internet

- Pruebas de estado de UI sin red y restaurada, login sin controles técnicos, bloqueo preventivo de operación online-only. No se accedió a Supabase ni se realizaron ventas.

---

# Good King 0.9.42 · Actualizaciones limpias

- Se comprueba por prueba estática que no aparezca APK Vertical, 9001, 9002 ni acceso duplicado en la pantalla pública. Sigue descarga GK Impresión 0.3.7 y volver. No cambia controlador ni flujo de ventas.

---

# Good King 0.9.41 · Pulido tras éxito físico

- Usuario confirmó impresión física de pedido 9 cliente y cocina sin desfase, y botón Seguir vendiendo visible. Observó FIN PEDIDO y parpadeo de pantalla de confirmación.
- Ajuste limitado: separar última línea existente y enviarla como texto de cierre antes del avance; no se añade rótulo. Retorno directo antes de refrescar; sin botones de verificación/reintento en el conector.
- Pruebas estáticas/protocolo, compilación CI y prueba física de formato aún por verificar. Sin cambios a caja ni Supabase.

---

# Good King 0.9.40 · Botón Seguir vendiendo

- Prueba del usuario 0.9.38: tras enviar cocina faltaba Seguir vendiendo. Causa verificada en condición UI: printStage=cut seguía ocultando botón incluso al regresar con pendingCopy=kitchen.
- Se añade aserción de visibilidad del botón, ayuda/reintentos ocultos y salida sin nuevo ticket ante fallo de apertura. Conector 0.3.6 intacto. No se registran ventas de prueba.

---

# Good King 0.9.39 · Corrección de salida diferida

- Reporte físico del cliente: primer envío de cliente 5 sacó el ticket de prueba 9000; al enviar cocina 5 salió cliente 5; al reintentar apareció cocina 5. Esto prueba desfase de una solicitud.
- Causa técnica sustentada: el ejemplo oficial SUNMI exige terminar la salida tras imprimir una imagen, de lo contrario queda en caché. Ver https://github.com/shangmisunmi/SunmiPrinterDemo/blob/master/app/src/main/java/com/sunmi/printerhelper/utils/SunmiPrintHelper.java y BitmapActivity. El 0.3.5 enviaba solo la imagen.
- Ahora la imagen se envía con callback intermedio, luego salto de línea, luego avance de tres líneas con callback final. No se considera éxito físico por el acuse. Sin modo transaccional, sin prueba automática 9000. Si papel equivocado, detener sin reenviar.
- Prueba local del protocolo/identidades; falta compilación Android CI y prueba física con 9001 y 9002.

---

# Good King 0.9.38 · Prueba de impresión

- Prueba local de JavaScript: pedido 4 cliente/cocina seguido de pedido 5 cliente/cocina, snapshot inmune a cambios, click doble ignorado, callback tardío rechazado, reintento explícito de la misma copia, identidad número/tipo verificada en código Android.
- Compatibilidad ES2017, pruebas online, recuperación caja, historial, reinicio y vertical superadas. No se ejecutó la prueba Chromium: binario no disponible, descarga bloqueada (403). No se efectuaron ventas ni escrituras de producción.
- Compilación y firma APK 0.3.5 dependen de Actions; prueba de papel real todavía pendiente. La aceptación de SUNMI no acredita papel impreso.

---

# Good King 0.9.36 · Apertura de caja confirmada

- Causa verificada en producción: propietaria activa, 0 cajas en Supabase después de reinicio autorizado; el flujo 0.9.35 mostraba un aviso al vender y podía usar la apariencia de una caja local. No era un bloqueo de permisos.
- RPC SECURITY INVOKER, membresía autenticada, permiso anon revocado, fecha y hora del servidor, bloqueo transaccional de apertura y restricción única día/negocio, fondo explícito, registro de auditoría en la misma transacción. Permite 0 Bs; no abre automáticamente ni modifica el fondo de una caja existente.
- Pruebas SQL con identidad real de propietaria y RLS: apertura, segunda solicitud devuelve la misma caja sin alterar fondo, rechazo de fecha incorrecta y saldo negativo; inserción de pedido 1 y línea ligada a caja y lectura de ambos. ROLLBACK: 0 cajas, 0 ventas, 0 líneas, 25 productos. Sin ventas de prueba persistentes.
- Chromium 360 px, reloj UTC: caja local fantasma no cuenta como confirmada, tocar Confirmar pedido conserva carrito y abre formulario, fondo 0, respuesta de RPC perdida tras apertura, siguiente intento reconoce caja existente, no duplica, pedido 1 asociado al ID exacto y vista de impresión. Pasaron compatibilidad ES2017, navegador cuatro perfiles, PWA, caja histórica, modo online y reinicio.
- Actualización web; los APK Vertical 0.9.35 e Impresora 0.3.4 no necesitan reinstalación. Pendiente la prueba de uso real y de papel en SUNMI.

---

# Good King 0.9.35 · Auditoría y reinicio autorizado

- Supabase producción: cinco ventas, seis líneas y una caja de prueba eliminadas junto con sus eventos y auditorías transaccionales. Verificación posterior: cero ventas, líneas, cajas y eventos de prueba; 25 productos y 4 categorías conservados. Huella del catálogo intacta: 68f624e769bf4996096279ac20cd3ace. Se conserva configuración, usuarios, recetas, inventario y listas. Barrera de fecha impide reinserción de ventas/cajas antiguas; reinicio local aislado e idempotente.
- Foto de incidencia: cocina 4 aparece antes del cliente 5. Código anterior: envío combinado y cierre automático al recuperar visibilidad. Protocolo nuevo: un ticket, un identificador, una confirmación de papel, sin reenvíos automáticos. Prueba simulada Nº 4 y Nº 5, dos copias por separado, callbacks tardíos y reintentos explícitos superada. Antiguo buffer no confirmado se descarta sin imprimir.
- Rendimiento: sincronización rápida tras guardar venta fresca evita reconciliación histórica y descarga completa redundante; conserva confirmación remota de cabecera y todas sus líneas. Aún son escrituras REST separadas, no una única transacción del servidor.
- Interfaz: toque real emulado en Chromium, suma por imagen y botón +, cantidad blanca con texto oscuro y tamaño mayor, marca verde, desaparición al llegar a cero, carrito dinámico. Pasaron cuatro perfiles de navegador, PWA y modo ligero.
- Orientación: manifiesto de PWA y bloqueo nativo en ambas actividades de Good King Vertical; Chrome por sí solo no garantiza bloqueo.
- Pasaron sintaxis ES2017, impresión, reinicio, orientación, operación en línea, recuperación de caja e histórico. Se actualizaron dos pruebas obsoletas a las barreras de modo en línea: reintento y bloqueo de red, preservación de pendientes, rechazo de identidad incorrecta, recuperación de sesión y token. Ambas pasaron, además de test:next.
- Compilación Android y firma de los dos APK verificadas en CI 52896382496; ambos archivos públicos se descargaron y pasaron unzip -t. Impresora 0.3.4: SHA256 85db3ad3141399b2b6945597f1a3b8400fb552ff3a61f95c785441fad580340d. Vertical 0.9.35: SHA256 5013eb82b402445fb8710bb1aa4efa3b33568284a7c48e04adb8eb02b4fdd6ab. Pendiente: instalación y prueba física de impresión en SUNMI y prueba integral de actualización desde paquete anterior. Ninguna venta real creada por la auditoría. Asesores de Supabase reportan advertencias preexistentes sobre funciones SECURITY DEFINER, protección de contraseñas filtradas e índices FK. Numeración y escritura concurrente en múltiples terminales requieren validación adicional.

---

# Good King 0.9.34 · Caja histórica y ajustes táctiles

- Producción (solo lectura): Supabase devolvió repetidamente HTTP 409 por `sales_cash_session_id_fkey` en pedidos del 29/12; la jornada del 30/12 sí tiene caja válida. No se escribieron ni eliminaron datos de producción.
- Prueba de aislamiento con IndexedDB y servidor simulado: conserva el pedido y sus movimientos originales, excluye revisión de la cola activa, protege conflictos de hoy, ventas ya remotas, apertura pendiente y stock ambiguo; confirma stock de nube antes de reutilizarlo. Prueba idempotente.
- Pasaron recuperación de caja, modo online, sintaxis ES2017, impresión cliente/cocina, retrato y modo ligero.
- Chromium: interfaz móvil y capacidades antiguas, SUNMI simulado y escritorio; toque real emulado sobre imagen dos veces + botón más, cantidad y total, agotado, carrito vuelve a ocultarse al llegar a cero; bloqueo vertical no interrumpe venta si Android lo deniega.
- PWA: instalación atómica, compilación incongruente rechazada, versión no verificable ante fallo de red, conservación de IndexedDB y acceso alternativo.
- Descarga APK 0.3.3 disponible junto a la app: SHA-256 3812ee9d25914f2b8e1cb7bd8e4d7a24c98eb23eaf4f3da20662978a88e17007, idéntico al APK publicado. No se requiere una nueva firma ni reinstalar si ya funciona.
- Pendiente: confirmar una venta real y el comportamiento de la orientación en el SUNMI físico; revisar los pedidos históricos que permanezcan en el dispositivo. No se simula un cobro de producción.

---

# Good King 0.9.33 · Pruebas de recuperación de caja y conector

- Supabase de producción: consulta de registros y logs en modo lectura; identificado HTTP 409 / SQLSTATE 23503 en `sales_cash_session_id_fkey`. No se crearon ventas de prueba ni se modificaron datos remotos.
- Prueba de recuperación aislada con IndexedDB simulado y respuestas Supabase controladas: identificadores de venta y línea persistentes, enlace de sesión válido, movimiento de caja, rechazo de números duplicados y sesiones ambiguas o cerradas; numeración actualizada desde nube; al recuperar pedidos anteriores, detiene el carrito antes de permitir un nuevo cobro.
- Pruebas de compatibilidad ES2017, modo exclusivamente en línea, confirmación de pedido, protocolo de impresión y orientación vertical: superadas.
- APK 0.3.3: recuperado del artifact 18285261598 de la ejecución 52827383483; se verificó por SHA-256 del ZIP y la descarga pública coincidió byte por byte. El job Android pasó la verificación de firma e identidad.
- Pruebas de interfaz Chromium, instalación y actualización física en SUNMI: pendientes; el entorno no tenía un ejecutable Chromium funcional. No confundir pruebas simuladas con una venta real confirmada.

---

# Good King V0.9.0 · Informe de saneamiento

Fecha de preparación: 2026-08-08

## Resultado

La entrega superó las verificaciones estáticas y de empaquetado disponibles en el entorno de desarrollo. Las pruebas que necesitan el proyecto real de Supabase, las cuentas reales, la impresora y la PWA instalada deben completarse después de publicar la versión.

## Verificaciones superadas

- Sintaxis JavaScript válida en `app.js`, `v06.js`, `v07.js`, `v08.js`, `v09.js` y `sw.js` mediante `node --check`.
- `APP_VERSION = 0.9.0` y esquema IndexedDB `DB_VERSION = 8`.
- Migración conservadora: se conserva `goodKingDB` y se agrega el almacén `syncConflicts` sin borrar los almacenes previos.
- Índices locales para conflictos por estado y entidad.
- Sin identificadores HTML duplicados.
- Todos los recursos locales referenciados por HTML existen.
- Manifest JSON válido, nombre V0.9.0, `start_url`, iconos 192/512 y `maskable` presentes.
- Service Worker con caché `good-king-v090-shell` e inclusión de `v09.js`.
- Cola V0.9 con estados `pending`, `error`, `blocked`, backoff progresivo y reintento manual.
- Protección de datos locales pendientes durante descarga remota.
- Conflictos incluidos en `EXPORT_STORES`, por tanto forman parte de respaldo/restauración.
- Panel de Control remoto restringido en la interfaz a administrador/propietaria.
- Anulación de ventas bloqueada en frontend para ayudante.
- SQL V0.9 incluye RPC `good_king_dashboard_v090`, índices y refuerzo de políticas.
- Archivo de verificación SQL incluido.
- ZIP de GitHub Pages generado con archivos directamente en la raíz.
- Comprobación SHA-256 generada para archivos de publicación.

## Comportamiento de sincronización V0.9

1. Una operación se guarda primero localmente.
2. Se coloca en `syncQueue`.
3. Si falla el envío, se aplica espera progresiva para no saturar la conexión.
4. Tras ocho fallos consecutivos, el registro queda `blocked` y no se pierde.
5. El Centro de sincronización permite habilitar nuevamente esos registros.
6. Durante una descarga, un cambio remoto no puede sobrescribir un cambio local aún pendiente.
7. Cuando el cambio local se sincroniza, el conflicto asociado se marca como resuelto.
8. Web Locks evita que dos pestañas del mismo navegador ejecuten la cola al mismo tiempo cuando la API está disponible.

## Pruebas pendientes en entorno real

- Ejecutar `08_good_king_v090_migration.sql` en el proyecto real de Supabase.
- Verificar `09_good_king_v090_verification.sql`.
- Iniciar sesión como administrador, propietaria y ayudante.
- Registrar una venta en la computadora y verla desde el Control remoto del celular.
- Registrar una venta sin internet, reconectar y confirmar que aparezca una sola vez en Supabase.
- Confirmar que el ayudante no pueda anular una venta ni acceder a módulos administrativos.
- Confirmar consumo/reversión de inventario multi-dispositivo.
- Probar compra, gasto, fiado y abono con sincronización real.
- Probar cierre de caja después de operaciones reales.
- Descargar un respaldo V0.9 y restaurarlo en un dispositivo de prueba.
- Probar comanda y ticket con la impresora térmica elegida.
- Instalar/actualizar la PWA desde GitHub Pages en Android.

## Limitación del entorno de pruebas

El navegador Chromium disponible para automatización en este entorno bloquea por política administrativa la navegación a `localhost` y `file://`. Por ello no se afirma una prueba visual automatizada completa de la PWA. La estructura, recursos y sintaxis sí fueron comprobados; la prueba de ejecución móvil se debe realizar después de publicar en HTTPS.

## 0.9.46
- Compatibilidad ES2017, regresión del conector directo y limpieza de pruebas superadas localmente.
- El receptor usa las RPC existentes; no hay ventas de prueba nuevas en producción.
- Validación física desde dos dispositivos y SUNMI pendiente.
- Prueba aislada de emisor/receptor: doble clic no duplica petición; pérdida de respuesta de confirmación conserva el estado nativo y no repite cliente; cocina después del cliente. Navegador Playwright no disponible localmente; compilación APK pendiente de CI.

## 0.9.47 — comprobaciones del receptor
- Paquete HTML/JS completo analizado como ECMAScript 2017 (Chrome 55); se ejecutó el mismo paquete que se incorpora al APK en VM con respuestas Auth/REST simuladas: credenciales incorrectas, ingreso correcto, registro de dispositivo, cierre local.
- Dos pedidos de ejemplo, cuatro copias ordenadas; respuesta de confirmación perdida, acuse recuperado sin repetir envío; contenido/distinto número, botón emisor antirrepetición y receptor registrado desconectado.
- Supabase real: prueba en transacción ROLLBACK, identidad autenticada de propietario, caja abierta existente, dos emisores, receptor desactivado, enqueue idempotente, reactivación, orden 4 copias y claim perdido, payload no modificable. Consulta posterior: 0 ventas, 0 tickets, 0 receptores y 0 dispositivos TEMP. No se alteró la caja/catálogo.
- Se conserva intacto el código del conector directo GK Impresión 0.3.7. La impresión física del APK receptor 0.1.1 y el inicio de sesión real con credenciales del usuario quedan por probar en SUNMI. Estado de software térmico: aceptación de envío, no detección independiente de papel.
- Revisión de seguridad Supabase: avisos preexistentes de Auth y funciones de inventario/roles; ninguna función nueva SECURITY DEFINER. No se modificaron funciones ajenas a impresión.
