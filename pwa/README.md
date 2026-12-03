# TaxiControl para iPhone

Esta versión es una PWA: se publica como sitio estático y se agrega a la pantalla de inicio desde Safari. No necesita cuentas ni un servidor de datos; cada dispositivo guarda su historial localmente.

## Publicación e instalación

1. Publica **el contenido de esta carpeta** (`pwa`) en un hosting estático que use HTTPS.
2. En cada iPhone, abre la dirección publicada en Safari.
3. Toca **Compartir** y luego **Añadir a pantalla de inicio**.
4. Abre TaxiControl desde el nuevo icono. Después de la primera carga podrá funcionar sin conexión.

La vista previa con `python -m http.server` sirve para probarla en una computadora, pero no permite instalarla desde otros iPhones. Para compartirla, se necesita una dirección HTTPS accesible.

## Historial y respaldos

- Los datos se guardan en el almacenamiento local del navegador de cada dispositivo. No se envían a otras personas ni se sincronizan entre teléfonos.
- Descarga respaldos periódicamente desde **Respaldo**. Al cambiar de teléfono o dirección web, importa el archivo allí.
- También se puede importar el archivo `movimientos.txt` que genera la versión Java de escritorio.
- Borrar los datos del sitio o del navegador puede eliminar el historial local.
