## 0.9.47 — GK Receptor 0.1.1
- Corrige acceso del APK: transporte de Auth que faltaba en el paquete, compatibilidad Android antiguo, mensajes de credenciales/red/permisos y contraseña visible solo bajo petición.
- Sesiones independientes: cerrar sesión en un móvil o receptor no revoca los demás dispositivos.
- Cola persistente para receptor registrado aunque esté desconectado; conserva dos copias inmutables, orden cliente → cocina, acuse de nube idempotente y revisión excepcional de envíos inciertos.
- Receptor recupera modo activo en el mismo dispositivo, reconecta con espera progresiva y muestra último envío. La instalación 0.1.1 usa un identificador distinto para evitar conflicto de firmas de APK de prueba; desactivar la anterior antes de usarla.
- Impresión directa GK Impresión 0.3.7, catálogo, caja y ventas sin cambios funcionales.

## 0.9.46
- Emisor opcional y receptor separado para SUNMI; numeración central del pedido. GK Impresión 0.3.7 conservada.

## 0.9.45
- Supabase GOOD KING: propietario autorizó y confirmó eliminación de pedidos de prueba 1–12. Se retiran sus UUID de históricos y colas locales; recalcula contador, conserva caja y productos, impide reenvío desde versión actual.
- Se retiran botones manuales de sincronizar, se conserva sincronización automática y recuperación excepcional.

## 0.9.44
- Usuario confirmó físicamente pedido 10 huevo: cliente, cocina, texto limpio, botón Seguir vendiendo. Chrome podía no emitir evento de visibilidad y mostraba una falsa alarma. Ahora espera y deja siguiente paso/volver sin avisar error por ausencia de evento, sin reenviar; error explícito sigue visible.

## 0.9.43
- Sin internet se oculta el formulario y se muestra Conéctese a internet; al recuperar conexión vuelve la sesión o el ingreso. Retira diagnóstico/actualización/reparación/datos de conexión y texto de Supabase del login. Conector y ventas sin cambios.

## 0.9.42
- Actualizaciones: solo descarga de GK Impresión 0.3.7 y volver. Se retiran enlace Good King Vertical, controles 9001/9002 y acceso duplicado. Impresión y datos sin cambios.

## 0.9.41 — GK Impresión 0.3.7
- Validación física del 0.3.6: pedido 9 limonada Bs 3, cliente y cocina correctos; Seguir vendiendo visible.
- Mantiene el cierre de imagen con texto y avance; imprime la última línea real (no FIN PEDIDO), una sola vez. Elimina el botón de confirmación/reintento del conector y el parpadeo antes de volver.

## 0.9.40
- Arregla botón Seguir vendiendo oculto en paso cocina; oculta ayuda y reintentos del flujo de venta. Conserva Listo sin imprimir, Imprimir cocina y X para detener si el papel no corresponde. Mismo conector 0.3.6; sin cambios caja o Supabase.

## 0.9.39 — GK Impresión 0.3.6
- Cada imagen termina con salto de línea y avance de papel antes de devolver el control; corrige la omisión descrita por SUNMI. El conector no carga un pedido 9000 al abrirse; solo permite avanzar la salida pendiente.
- Ante ticket equivocado o ausente se detiene la impresión sin reenviar, ni perder la venta.

## 0.9.38 — impresión directa, conector 0.3.5
- En Chrome/SUNMI, una sola ruta versionada. Cliente primero; después de comprobarlo, Imprimir cocina; al comprobar cocina, Seguir vendiendo. Sin campo de nombre ni confirmación duplicada.
- Copias congeladas por pedido, identificador único y validación número/tipo. El conector usa envío directo sin abrir/cerrar/confirmar el búfer transaccional.
- No cambia caja, catálogo, ventas ni Supabase. Prueba física SUNMI pendiente.

## 0.9.36
- Apertura de caja transaccional en el servidor, autorizada por la cuenta activa. Sin éxito optimista ni caja abierta basada exclusivamente en el dispositivo.
- Si falta caja al vender, abre formulario y conserva el carrito. Zona horaria del negocio, evita abrir dos cajas y resuelve respuestas perdidas.
- APK Vertical 0.9.35 y conector 0.3.4 siguen siendo compatibles; actualización web únicamente.

## 0.9.35

- Reinicio explícitamente autorizado de ventas, caja, colas y auditoría de prueba; catálogo sin modificaciones. El servidor rechaza reenvíos anteriores al reinicio.
- Número central blanco con texto negro y marca verde en el producto seleccionado, retirada al llegar a cero.
- Envío de una sola copia por solicitud, sin inferir éxito al volver de Android ni enviar cocina anticipadamente. Nuevo conector 0.3.4 imprime fuera del modo de transacción y pide comprobar el papel.
- Good King Vertical 0.9.35 integra impresora de una copia y bloqueo nativo retrato.
- La venta confirmada no espera descarga completa de catálogo/historial ni auditoría de fondo.

## 0.9.34

- Separa del envío automático pedidos de una jornada anterior cuya caja no existe en Supabase, tras verificar que la venta no llegó a la nube. Conserva los datos para revisión y respaldo; no mueve ni repite cobros.
- Tocar una imagen suma una unidad; la barra Ver pedido aparece solo con carrito no vacío.
- Intenta el bloqueo vertical en pantalla completa del SUNMI; si el sistema se niega, no bloquea las ventas.
- Descarga el conector firmado 0.3.3 desde la aplicación publicada.

## 0.9.33

- Tras recuperar un pedido anterior, detiene la confirmación del carrito y exige revisar Pedidos antes de un nuevo intento; nunca crea otro cobro automáticamente. Incluye la reparación de caja 0.9.32 y el APK publicado.

## 0.9.32

- Verifica la caja y numeración de pedidos en Supabase antes de guardar.
- Recupera referencias de caja local obsoletas cuando existe una caja inequívoca del mismo negocio y jornada; conserva UUID, movimientos y auditoría. No modifica ventas ya sincronizadas ni resuelve conflictos ambiguos automáticamente.
- Publica el APK 0.3.3 previamente verificado.

## 0.9.31

- PWA en orientación vertical; solicita bloqueo de orientación al sistema cuando el navegador lo permite.
- En navegadores sin bloqueo, protege el menú y los diálogos contra el diseño horizontal, sin perder el pedido.
- Escala móvil fija al 100 %. Conserva el modo en línea y el protocolo de impresión 0.3.3.

## 0.9.30
- Acceso exclusivamente online; no continuar sin conexión.
- No confirmar impresión de venta hasta verificar pedido completo en Supabase.
- Conserva registros pendientes existentes sin borrarlos.

## 0.9.29
- Reinicia el contexto de impresión antes de cada pedido. ID de solicitud único.
- Conector 0.3.3 opcional: transacción limpia por copia, papel confirmado y prueba de dos pedidos antes de activación.

## 0.9.28
- Arte aprobado por nombre exacto, incluso con URL incorrecta sincronizada.
- Fichas completas, compactas y selector de cantidad naranja.

## 0.9.27
- Nuevas imágenes de salchipapa, hamburguesa simple, lomo y cortes de pollo con identidad Good King.
- Cuarto pierna y contra con su propia imagen; los títulos de las fichas quedan completos en formato 4:3.
- Imágenes JPEG ligeras disponibles sin conexión; conserva datos, precios y configuraciones.

## 0.9.26
- Cuatro pestañas fijas: Pollos, Comidas, Bebidas y Extras.
- Fichas con fotos de borde a borde, precios grandes y cantidades junto al precio.
- Referencias fotográficas locales y carga gradual. No se reinicia ninguna venta.

## 0.9.25
- Catálogo de apertura, cuatro categorías y precios indicados.
- Cliente antes de cocina, menú sin duplicados, dictado en campos de texto.
- Limpieza única de datos ficticios anteriores al corte; preserva operaciones posteriores.

## 0.9.24
- Prioriza Impresora Lite Good King 0.3.2 en el SUNMI y Android 7.1.2 dedicado; el respaldo se elige explícitamente.
- Envía cliente y cocina al mismo conector, y recupera la misma ruta sin reimpresión automática.
- Identifica el conector activo dentro de Actualizaciones y conexión.

## 0.9.23
- Descarga directa del conector 0.3.2 desde el menú; prueba y activación separadas.
- Nombre y paquete independientes, configuración Android igual a 0.1.2.

## 0.9.22
- Separa actualización de aplicación y conector; botones de alto contraste.
- La nube admite una caja abierta por negocio y jornada; reintento único de registros afectados por la restricción anterior.
- No se elimina la cola local ni se inventan cierres de caja.

## 0.9.21
- Elimina el buscador del catálogo y su lógica.
- Restaura acceso en línea si se pierde la caché de la aplicación, sin limpiar registros locales.
- Entrada alternativa de la misma aplicación.

## 0.9.20
- Carrito vertical, búsqueda oculta, limpieza visible, cuatro indicaciones rápidas, QR sin efectivo y billetes de Bs 10 a 200.
- Flujo SUNMI opcional con dos tickets y encabezado grande.

# Changelog Good King

## V0.9.19
- POS sin vista previa extensa ni selectores de formato; botones de impresión visibles, navegación y carrito simplificados.
- Indicaciones rápidas sin redundancias, voz opcional para nombre si el navegador la soporta.
- Detalle del error bloqueado visible a administradores; no elimina ni altera la cola de sincronización.

## V0.9.18
- Solo conector compatible en ventas Android: cliente primero; cocina tras separar el papel y confirmar manualmente.
- Ticket compacto de 32 columnas, pedido centrado, nombre opcional y vista previa por copia.
- Piloto opcional de impresión gráfica de 58 mm, con confirmación física antes de activarlo; conserva el conector 0.1.2 por defecto.

## V0.9.17
- Diagnóstico permite abrir directamente el conector instalado por esquema Android, sin iniciar Play Store ni volver a descargar el APK.

## V0.9.16
- Restaurar miniaturas en modo ligero, con máximo de dos cargas simultáneas y sin reconstruir tarjetas al cambiar cantidades.
- Diagnóstico SUNMI local sin lanzar Play Store; APK de prueba permanece sin cambios.

## V0.9.15
- Descarga del candidato Android 0.1.2 desde el propio POS. Instalación explícita de Android; no modifica datos web ni instala automáticamente.

## V0.9.14
- Enlace explícito para conector original y candidato de compatibilidad separado; evita conflictos de firma.
- Impresión de texto sin buffer y diagnóstico del servicio SUNMI, sin reintentos de impresión automáticos.
- Transferencia manual por portapapeles mediante acción del usuario.

## V0.9.13
- Modo ligero automático y reversible; máximo de 16 tarjetas por página, búsqueda global, sin descargar fotos del catálogo.
- Logotipo e iconos comprimidos; caché de fotos externas prescindible eliminada y caché nueva limitada.
- Sin descarga doble del catálogo ni cargas completas repetidas inmediatamente después de tickets; envío pendiente y sincronización manual preservados.
- Respaldo automático diferido cuando el POS está ocupado.

## V0.9.12
- Recuperación explícita de sesión con la misma identidad y protección de IndexedDB.
- Renovación de token única; conservación ante fallos temporales y clasificación de errores.
- Sincronización diferida durante el pedido/ticket, reintento al cerrar ticket.
- Conector SUNMI 0.1.1 conservado y flujo web probado; impresión física pendiente.

## V0.9.11
- Recuperación de SUNMI sin pérdida de venta, control de doble toque y página de ayuda.
- Menos lecturas y redibujados de ventas, catálogo y menú; respaldo automático diferido.
- Conector Android 0.1.1, pendiente de verificación física y firma del dispositivo.

## V0.9.10
- Avisos de sincronización con motivo visible, reintento y distinción de cola normal.
- Sin cambios en el esquema ni eliminación de datos.

## V0.9.9 — candidato
- Búsqueda global, cobro exacto y selección de copias de ticket.
- Costos de receta, lista de mercado transaccional y protección de sincronización.
- Panel remoto consistente, revisión de actualización PWA, pruebas adicionales.
- Sin migraciones nuevas; pruebas físicas y remotas pendientes.

## V0.9.8 — candidato
- Versionado consistente y actualizaciones PWA atómicas.
- Interfaz compacta, catálogo sin renderizado completo al cambiar cantidad, menos avisos.
- Protección local de caja cerrada y anulación duplicada; impresión separada de venta guardada.
- Conector Android SUNMI opcional, pendiente de compilación y validación física.
- Pruebas locales estáticas, navegador y PWA.


## V0.9.0
- Panel de control remoto administrativo.
- RPC Supabase `good_king_dashboard_v090`.
- Protección de conflictos remoto/local.
- Cola de sincronización con backoff y estado bloqueado.
- Web Locks para impedir dos sincronizaciones simultáneas en el mismo navegador.
- Reintento manual de registros bloqueados.
- Sincronización automática cada dos minutos cuando corresponde.
- Refuerzo de RLS para inventario y anulación de ventas por ayudante.
- Nuevo almacén IndexedDB `syncConflicts`.
- Diagnóstico y verificación ampliados.
- Service Worker y manifest actualizados a V0.9.0.

## V0.8.0
- Inventario, compras, gastos y reportes consolidados.
- Consumo/reversión de inventario por venta.
- Sincronización ampliada con Supabase.

## V0.9.4 — Caja, tickets y operación de insumos
- Monto recibido y cambio automático para pagos en efectivo.
- Dos tickets: comanda de cocina y comprobante de cliente.
- Prioridad visual para número, Mesa/Llevar e ítems de cocina.
- Carrito ampliado y desplazamiento visible en PC; mejor uso vertical en celular.
- Acceso Receta/Costos desde Productos preparados.
- Lista de mercado automática basada en stock mínimo, con actualización tras ventas.
- No modifica DB_VERSION; goodKingDB permanece en versión 8.

## 0.9.46
- Modo emisor opcional y receptor SUNMI 0.1.0, conserva impresión directa 0.3.7.
- Dos tickets por petición idempotente y numeración centralizada por RPC.
- Receptor en primer plano; pausa ante una salida incierta.
