# Good King 0.9.12
Consulta de producción de solo lectura: 1 venta, 1 sesión de caja, 61 productos, 44 eventos procesados y 3 dispositivos; último dispositivo 0.9.10, visto el 26 de diciembre. No se modificó ninguna tabla. La causa exacta del registro bloqueado local no es visible desde el servidor.
- Los tokens de renovación no se eliminan por una caída transitoria; renovaciones concurrentes se unifican.
- El menú prioriza recuperar sesión y permite confirmar la misma cuenta y negocio sin borrar IndexedDB. El usuario puede volver al trabajo local.
- Los errores de sesión o conexión interrumpen el envío sin gastar intentos por registro; los bloqueos auténticos permanecen revisables.
- El sincronizador espera a que el pedido/ticket termine para evitar trabajo pesado en el POS. Al cerrar el ticket programa una sincronización automática.
- Prueba de recuperación simula servicios remotos, utiliza IndexedDB y la cola real, y comprueba 13 registros, rechazo de identidad incorrecta y renovación concurrente.
- Se mantiene el conector nativo SUNMI 0.1.1 y el flujo alternativo probado en navegador. La confirmación de impresión física y de recepción de los 13 registros reales requiere operar el dispositivo.
