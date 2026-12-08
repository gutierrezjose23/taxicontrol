# JAGE para iPhone

Esta versión es una PWA: se publica como sitio estático y se agrega a la pantalla de inicio desde Safari. No necesita cuentas ni un servidor de datos; cada dispositivo guarda su historial localmente. Taxi y Colectivo están dentro de la sección Taxi y usan el mismo historial financiero. El registro muestra ingresos y gastos juntos, con un resumen automático mientras escribes.

Al abrir JAGE por primera vez, completa un formulario breve con la marca y el kilometraje que aparece en el tablero. La pantalla principal usará esa lectura como punto de partida y mostrará el avance. Los accesos flotantes permiten abrir rápidamente el registro financiero o el de mantenimiento.

## Publicación e instalación

1. Publica **el contenido de esta carpeta** (`pwa`) en un hosting estático que use HTTPS.
2. En cada iPhone, abre la dirección publicada en Safari.
3. Toca **Compartir** y luego **Añadir a pantalla de inicio**.
4. Abre JAGE desde el nuevo icono. Después de la primera carga podrá funcionar sin conexión.

La vista previa con `python -m http.server` sirve para probarla en una computadora, pero no permite instalarla desde otros iPhones. Para compartirla, se necesita una dirección HTTPS accesible.

## Historial y respaldos

- Los datos se guardan en el almacenamiento local del navegador de cada dispositivo. No se envían a otras personas ni se sincronizan entre teléfonos.
- Descarga respaldos periódicamente desde **Respaldo**. Al cambiar de teléfono o dirección web, importa el archivo allí.
- También se puede importar el archivo `movimientos.txt` que genera la versión Java de escritorio.
- En **Historial** puedes eliminar los movimientos financieros; se pedirán confirmación y los saldos volverán a cero. El sueldo objetivo y el mantenimiento se conservan.
- Si JAGE te pide configurar el vehículo después de una actualización, tus movimientos anteriores se mantienen; solo agrega la marca y la lectura inicial.
- Borrar los datos del sitio o del navegador puede eliminar el historial local.

## Mantenimiento y avisos

- La tarjeta **Mi vehículo** muestra la marca y la lectura inicial. En **Editar marca o kilometraje inicial** puedes corregir ambos datos; **Borrar kilometraje inicial** pide confirmación y solo elimina esa lectura. Después deberás ingresarla de nuevo; no borra los servicios ni las finanzas.
- En **Mantenimiento** registra la fecha, el servicio, el kilometraje y las observaciones del mecánico.
- El gráfico empieza con el kilometraje inicial y muestra la evolución de las lecturas registradas en los servicios.
- Las fechas iniciales sugeridas son aceite en 18 días, bujías en 2 meses y mantenimiento mayor en 45 días. Puedes editarlas o dejarlas vacías.
- Para crear alertas que sigan disponibles con JAGE cerrada, toca **Guardar y descargar avisos**. En iPhone, abre el archivo `.ics` desde Archivos y confirma **Añadir todo**. En Android, impórtalo con una app de calendario compatible con `.ics`. Revisa los permisos de alertas y sonido del calendario. La PWA no programa alarmas del sistema por sí sola.
- Los respaldos incluyen los datos financieros, los registros de mantenimiento y las fechas de aviso. Al importar un respaldo antiguo, JAGE conserva los movimientos y agrega la sección de mantenimiento vacía con fechas sugeridas.
