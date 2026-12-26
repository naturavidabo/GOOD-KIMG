# Good King 0.9.8-R1 — auditoría y candidato
Fecha: 26/12/2026. Base: 0.9.7-R3. No se ejecutaron migraciones ni operaciones en Supabase real.

## Hallazgos y solución
- Los módulos v09, v092, v093 y v094 sobrescribían etiquetas de versión asincrónicamente.
  En particular v09 esperaba almacenamiento y podía mostrar 0.9.1 sobre el código 0.9.7.
  Se eliminan esas escrituras; APP_VERSION y el HTML definen la versión.
  Esto explica el rótulo, pero no demuestra qué despliegue estaba usando físicamente el POS.
- Caché: el antiguo worker mezclaba navegación de red con recursos en caché.
  El nuevo worker valida HTML, bundle, configuración y metadatos antes de activar,
  utiliza un shell completo, conserva IndexedDB y limita la caché externa de productos.
  La reparación comprueba una nueva instalación sin desregistrar workers/cachés.
- Interfaz: menú ancho/compacto en pantallas pequeñas, fallback de ancho para Chromium
  antiguo, iconos problemáticos del menú ocultos en modo legacy, botones de venta
  agrupados. Mercado sigue accesible desde Más. Se quitan distintivos redundantes,
  descripción en tarjetas pequeñas y avisos de cada incremento.
- El catálogo no se reconstruye cada vez que se modifica una cantidad. Conserva sus
  nodos de imagen; se reducen las miniaturas Pexels y se acota su caché. No hay medición
  física de RAM en el T5921. No se encuentra una implementación de cámara/reconocimiento
  en los módulos activos; no se añadió una función ficticia.
- Venta: la transacción queda separada de la impresión; un fallo posterior no restaura
  el carro ni afirma que falló el guardado. Se valida caja vigente en la transacción;
  el stock se lee de nuevo dentro de la transacción. Anulación relee la venta
  en su transacción para no revertir inventario/caja dos veces.
- Impresión: ambos tickets web de 58 mm permanecen. En Android se añade envío explícito
  del ticket a conector nativo opcional, con vista previa, confirmación humana y
  resultado del SDK. El conector no accede a ventas, credenciales ni almacenamiento.
  No se imprime automáticamente ni se reintenta automáticamente. El APK aún no
  está compilado ni firmado y la impresora física no se ha probado.

## Resultados de pruebas ejecutadas
- npm run build:compat: correcto.
- npm test: correcto; bundle y service worker ES2017, versionado, UUID/fallbacks
  y datos de tickets/intent.
- npm run test:browser con Chromium headless: 3 perfiles (390×844, 360×640 con
  capacidades legacy simuladas, 1280×800). Acceso, etiqueta de versión tras iniciar,
  menú, carrito, conservación de nodos, anulación única, caja cerrada y formato
  térmico (204.1 px = 54 mm de ancho imprimible): correcto.
- npm run test:pwa: correcto; instalación en subdirectorio, rechazo de compilación
  incoherente, navegación sin conexión, conservación de IndexedDB y consulta de
  versión que no finge estar actualizada sin internet.
- Todos los flujos anteriores se ejecutaron en localhost con red externa bloqueada.
  Android 7.1/Chrome 62 real y hardware SUNMI no han sido validados.

## Pendientes antes de producción
1. Compilar, firmar y probar el conector en un SUNMI autorizado. No instalar
   sobre el navegador ni eludir políticas de administración.
2. Comprobar versión y zoom del Chrome/WebView físico y el rendimiento de catálogo.
3. Comprobar acceso, RLS, sincronización y recuperaciones en un proyecto aislado.
   Los archivos SQL existentes habilitan RLS, pero las políticas instaladas no se
   verificaron en la base real. No ejecutar SQL histórico como parte de este candidato.
4. Ensayar dos terminales desconectadas: el esquema remoto exige número de pedido
   único por negocio/día y el contador se genera localmente; esto puede producir
   un conflicto al sincronizar. Resolver mediante numeración coordinada o un
   identificador de terminal, con diseño y pruebas de migración antes de publicar.
   También verificar atomicidad del envío remoto de cabecera, líneas y stock.
5. Probar la actualización desde 0.9.7 real y el menú de acceso con un pedido
   pendiente. No borrar datos de Chrome. La prueba física sigue siendo obligatoria.
6. Resolver los puntos restantes de auditoría comercial (compras, recetas, informes,
   usuarios/roles y sincronización multi-dispositivo). No declarar completados.
