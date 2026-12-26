# Good King 0.9.7 — candidato de compatibilidad

## Alcance
- Mismo núcleo de venta, inventario, caja, permisos, autenticación, IndexedDB y Supabase. No migración SQL.
- Compilación a Chromium 55 (Android 7.1 WebView como objetivo orientativo; la versión real del motor manda). La aplicación moderna sigue usando su funcionalidad normal.
- Fallbacks de APIs, identificadores UUID válidos incluso sin randomUUID, tiempo de espera de red cuando AbortController no existe y diseño básico para motores sin Grid/min().
- Selección persistente de impresión convencional 3×5 o formato de 58 mm. Se imprime solo bajo acción del usuario y no se registra otra venta.
- El ancho de contenido es 54 mm; seleccionar papel de 58 mm en el diálogo/controlador disponible. Una PWA no accede por sí sola al servicio interno de impresión de SUNMI.

## Prueba física pendiente (SUNMI V2 Pro T5921)
Requiere acceso autorizado a Android e instalación autorizada. Confirmar Android y WebView reales, conectividad TLS, acceso, catálogo, venta de prueba, cierre de caja, sincronización, almacenamiento y reinicio. Probar ticket cocina/cliente sin venta real; validar ancho, tipografía, cortes y reimpresión. Si no aparece servicio de impresión Android, construir un contenedor Android con SDK SUNMI Printer Interface Library (https://github.com/shangmisunmi/SunmiPrinterDemo), minSdk 25 o compatible con el dispositivo, comprobación de origen HTTPS de Good King y salida explícita de éxito/error. No inyectar la interfaz JavaScript nativa en otros dominios. No intentar forzar el MDM.

## Reproducción
npm install
npm run build:compat
npm test
npx playwright install chromium
npm run test:browser

Pruebas locales: compilación y análisis ES2017, referencias de versión y caché, APIs de compatibilidad y elección de formato. Prueba de navegador Chromium local: tres perfiles aprobados (móvil 390×844, capacidades antiguas simuladas 360×640, PC 1280×800). Se verificaron pantalla de acceso, UUID, apertura de los dos tickets de ejemplo, ancho térmico de 204 px (~54 mm) y cambio de formato sin errores JavaScript. La prueba bloquea tráfico externo y no realiza ventas reales. Se eliminaron la carga duplicada de v092 y el registro duplicado del service worker; consultas de arranque esperan la apertura de IndexedDB. No se verificó Android/WebView antiguo real, impresora física ni ventas contra producción.

## Política de despliegue
Rama de candidato: no fusionar hasta pasar pruebas de navegador, autenticación con cuenta de prueba, regresión de ventas y sincronización y comprobar que el service worker activa el shell completo. Android 7.1 no recibe parches modernos; restringir su uso a una red controlada y no almacenar credenciales de administración en él.
