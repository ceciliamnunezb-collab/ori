# Fondo del pie de página

Poné acá la imagen del pie con el nombre **`fondo.jpg`**. La app la toma sola
(está configurada en `web/src/sitio.ts`, `imagenPie`). Si el archivo no está,
el pie se muestra con un degradé verde pino, sin imagen.

Recomendaciones:

- Horizontal, de unos 1920 × 1080 px y menos de 500 KB (JPG calidad 75-80).
  Si la foto es vertical, recortala horizontal antes de copiarla.
- Que el centro no tenga detalles importantes: ahí va el logo, y la app le
  pone un velo oscuro encima para que se lea el texto.
- La imagen actual (una sala de espera) es propia y no lleva crédito. Si la
  reemplazás por una de un banco de imágenes, anotá acá el crédito.

Para usar un video en lugar de una imagen, ponelo acá (por ejemplo
`fondo.mp4`, sin sonido y liviano) y completá `videoPie` en `web/src/sitio.ts`.
