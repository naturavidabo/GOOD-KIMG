# Good King V0.9.36

Reinicio autorizado de ventas de prueba sin alterar el catálogo; cantidad blanca, marca de selección y confirmación real de cada copia de impresión.

Usar Good King Vertical 0.9.35 para orientación bloqueada y conector incorporado. Si se usa Chrome, instalar Good King Impresora 0.3.4 (paquete nuevo). El diálogo exige confirmar cada ticket por separado.

Apertura directa del conector SUNMI instalado desde diagnóstico.

Miniaturas graduales en modo ligero y diagnóstico local de instalación SUNMI.

Versión de consolidación operativa previa a V1.0.0. Integra control remoto, sincronización resistente a fallos, protección de cambios locales pendientes, permisos reforzados y diagnóstico ampliado.

## Corrección V0.9.15
- Enlace de descarga directa del conector SUNMI de prueba desde Conexión y actualizaciones y la pantalla de ayuda, sin caché offline del APK.

## Corrección V0.9.14
- Enlace SUNMI pulsable directo, conector alternativo con impresión de texto sin buffer, y recuperación manual del ticket.
- Ver `docs/CORRECCION_V0914.md`.

## Corrección V0.9.13
- Modo ligero automático para terminales SUNMI, navegadores Android antiguos y dispositivos de poca RAM; opción reversible en Conexión y actualizaciones.
- Catálogo paginado, fotos opcionales, recursos gráficos optimizados y sincronización sin descargas redundantes.
- Ver `docs/CORRECCION_V0913.md`.

## Corrección V0.9.12
- Recuperación de la misma cuenta sin eliminar registros pendientes; las fallas transitorias no bloquean la cola.
- Revisión de sincronización real y pruebas de impresión; no se modificó el esquema de Supabase.
- Ver `docs/CORRECCION_V0912.md`.

## Corrección V0.9.11
- Recuperación de impresión SUNMI, protección del ticket y optimización de rendimiento.
- Ver `docs/CORRECCION_V0911.md`.

## Corrección V0.9.10
- Indicador de sincronización sin falsas alertas y mensaje visible al abrir menú.
- Ver `docs/CORRECCION_V0910.md` para pruebas y límites.

## V0.9.9
- Venta ágil y búsqueda global; efectivo y cambio precisos.
- Copias de ticket seleccionables; costo por receta y lista de mercado protegidos.
- Protección de sincronización y dependencias, panel remoto coherente.
- Verificación adicional: `npm run test:next`, `npm run test:upgrade`.
- Ver `docs/ESTABILIZACION_V099.md` para las pruebas y los límites de publicación.

## Candidato V0.9.8
- Corrección de etiquetas antiguas que sobrescribían la versión mostrada.
- PWA con validación de compilación antes de activar, operación sin conexión y actualización que conserva la base local; no limpiar datos del navegador.
- Menú y catálogo compactos, menos avisos, selección sin reconstruir las fotos.
- Venta y reversión local protegidas contra fallos de impresión/caja cerrada/anulación repetida.
- Impresión 58 mm web y código fuente del conector opcional Android para SUNMI; el conector necesita compilación, instalación autorizada y prueba física.
- Sin nuevas migraciones SQL ni cambios en los datos de producción.

Pruebas: `npm install`, `npm run build:compat`, `npm test`, `npm run test:browser`, `npm run test:pwa`.
Para las pruebas de navegador instalar Chromium de Playwright o configurar CHROMIUM_BIN.
Consultar `docs/ESTABILIZACION_V098.md` y `android-printer/README.md`.

## Actualización histórica desde V0.8.0 (no repetir para V0.9.8)


1. Desde Good King descarga un respaldo manual.
2. Ejecuta `supabase/08_good_king_v090_migration.sql` en Supabase.
3. Ejecuta `supabase/09_good_king_v090_verification.sql`.
4. Sustituye los archivos del repositorio por este paquete.
5. No borres datos del sitio ni desinstales la PWA.
6. Abre Good King y acepta la actualización.
7. En `Más → Configuración`, ejecuta Verificación integral y Sincronizar ahora.

La base local mantiene el nombre `goodKingDB` y migra de esquema 7 a 8 agregando solamente el almacén `syncConflicts`.

## Funciones V0.9.0

- Panel **Control remoto** para administrador/propietaria.
- Resumen remoto de ventas, efectivo, QR, gastos, compras, deuda, caja y stock bajo.
- Estado de dispositivos conectados y errores remotos recientes.
- Cola de sincronización con bloqueo entre pestañas, reintento progresivo y registros bloqueados tras fallos repetidos.
- Protección de conflictos: un dato remoto nunca pisa un cambio local que todavía está pendiente de sincronizar.
- Centro de sincronización dentro de Configuración.
- Refuerzo de permisos: el ayudante no puede anular ventas ni realizar ajustes administrativos de inventario.
- Sincronización automática periódica cuando la app está visible y con internet.
- Respaldos incluyen el historial de conflictos de sincronización.
- PWA actualizada a caché V0.9.0.

## Archivos nuevos

- `v09.js`: control remoto, sincronización V0.9 y protección de conflictos.
- `supabase/08_good_king_v090_migration.sql`: RPC de control remoto y políticas reforzadas.
- `supabase/09_good_king_v090_verification.sql`: verificación posterior a la migración.
- `docs/ACTUALIZACION_ARQUITECTURA_V0.9.md`: actualización de la arquitectura.

## Seguridad

`config.js` contiene únicamente la clave pública publishable/anon necesaria en el navegador. Nunca colocar `service_role`, secret keys o la contraseña de PostgreSQL en el repositorio.

### Impresión remota (0.9.47 / GK Receptor 0.1.1)
Instalar GK Receptor 0.1.1 en la SUNMI, iniciar sesión con el correo exacto de Good King y activar. Dejar abierta la pantalla: la recepción es en primer plano. En cada celular, activar Impresión remota en el menú. Tras guardar el pedido, pulsar Imprimir en SUNMI una vez. El receptor registrado puede estar desconectado: la nube conserva las dos copias en orden y las entrega al reconectar. El acuse indica aceptación del envío por el servicio de impresión, no una prueba independiente de papel. Solo los intentos inciertos requieren revisar la copia.
Para vender directamente desde SUNMI, desactivar el receptor y volver a Good King. No instalar ni modificar GK Impresión 0.3.7. El despliegue del APK requiere compilación GitHub Actions y luego Pages; verificar la disponibilidad en receiver-download.html. El paquete distinto evita el conflicto de firma de versiones de prueba; no activar dos receptores simultáneamente.
