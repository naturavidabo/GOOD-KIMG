# Good King V0.9.9 — candidato de estabilización

Cambios sobre 0.9.8, sin migraciones nuevas ni cambios a la base de producción.

- Venta: búsqueda global sin distinguir acentos, importes en centavos, cantidad entera positiva, campo de efectivo estable al escribir, cambio y faltante explícitos.
- Tickets: selección cliente/cocina/ambos, misma selección en vista previa e integración nativa; no se inventa el efectivo recibido de una venta descargada.
- Costos: cálculo a partir del inventario actualizado dentro de la transacción de venta; costos directos e indirectos y advertencia de cobertura insuficiente.
- Inventario: lista de mercado automática transaccional, sin duplicados ni sobrescritura de filas manuales.
- Sincronización: cambios pendientes, fallidos o bloqueados protegen la entidad local; comparación de fechas; recetas/listas actualizadas de forma agrupada; UUID de detalle estable; orden por entidad y dependencias de caja/venta/consumo. El panel remoto no mezcla utilidades locales con totales remotos.
- PWA: registro estable del worker y nueva lectura del registro al solicitar actualización; conservación de IndexedDB y caché de versión completa.

## Verificación local

Ejecutar npm install, npm run build:compat, npm test y, con Chromium disponible, npm run test:browser, npm run test:pwa, npm run test:next, npm run test:upgrade (referencia anterior mediante GK_PREVIOUS_REF, por defecto HEAD^).

El navegador de pruebas usa un servidor local y bloquea conexiones externas. No valida RLS, autenticación, concurrencia de dos terminales contra Supabase ni impresora física. El conector SUNMI de 0.9.8 requiere compilación e instalación autorizada y validación de impresión real (58 mm, cocina y cliente, fallos y reimpresión). No activar impresión automática antes de esa validación. La actualización desde el botón de la versión anterior se probó en Chromium local: bloquea si hay pedido abierto, activa 0.9.9 cuando se acepta y conserva IndexedDB. Falta verificar en el equipo real.

Antes de publicar: respaldo, revisión de PR anterior, ambiente de prueba con esquema equivalente, pruebas de caja y sincronización multi-terminal, pruebas en el teléfono/POS, y aprobación de publicación. No borrar datos del navegador ni ejecutar migraciones históricas.
