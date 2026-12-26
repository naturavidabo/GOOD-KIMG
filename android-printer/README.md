# Conector opcional Good King para SUNMI (candidato no compilado)
La PWA conserva sus datos y su sesión originales en Chrome. Una app Android separada
recibe únicamente el texto del ticket mediante un intent explícito al paquete
`bo.goodking.print`. El operador confirma desde la vista previa nativa; el
conector usa el servicio oficial SUNMI y muestra el resultado informado por el SDK.
No requiere permiso de Internet, acceso a Supabase ni a la base local.
No modifica ni elude administración MDM, SOTI o GoDroid.

## Compilar y probar
Android Studio, JDK 17, Android SDK 35 y Gradle 8.9. Abrir esta carpeta,
sincronizar dependencias (Google Maven y Maven Central) y generar APK de prueba.
El SDK oficial es `com.sunmi:printerlibrary:1.0.18` según
https://github.com/shangmisunmi/SunmiPrinterDemo .
Instalar solamente con autorización del administrador del POS. Probar primero el
conector desde su propio icono, luego desde Conexión y actualizaciones → Probar
impresora SUNMI y finalmente desde la vista previa de un pedido de prueba.
Comprobar ambas copias, acentos, cambios, ausencia de papel y reimpresión.
Si no está instalado, Chrome no puede abrir el intent; la alternativa es Imprimir web
si el equipo tiene un servicio de impresión Android. No se afirma que ya funcione
físicamente. El conector fuente aún debe compilarse, revisarse y firmarse; no usar
en producción hasta la prueba real en el T5921.
