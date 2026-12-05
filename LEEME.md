# CLAVE · cartelera cinematográfica

Sitio estático con HTML, CSS y JavaScript, sin dependencias de ejecución ni compilación. Publica el contenido de `sitio/` tal cual. Los recursos usan rutas relativas; las URL canonical y Open Graph usan el dominio de `config.json`.

Desde la carpeta del proyecto:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory sitio
```

Abre `http://127.0.0.1:4173`. El índice lee JSON: necesita HTTP, no `file://`.

## Actualizar trabajos y medios

`trabajos.json` contiene los textos y el orden de las 22 piezas. `config.json` centraliza contacto y dominio. Tras editar el catálogo o recibir nuevos videos/capturas, ejecuta:

```sh
node sitio/generar.mjs
```

Requiere Node y `ffprobe` en PATH. Lee proporción, dimensiones, duración y audio del video original; considera la relación de aspecto de píxel. Lee únicamente las capturas `media/capturas/<slug>/01.jpg` a `08.jpg` que existan, aunque haya huecos, y registra sus dimensiones. Actualiza el JSON, las 22 páginas y los metadatos sociales del índice; elimina los HTML de trabajos ajenos al catálogo. Nunca escribe en `media/`.

Si falta un original, conserva los metadatos anteriores si existen, lo marca pendiente y avisa. No inventa duración ni resolución. Regenera cuando llegue el archivo. Una carpeta sin capturas produce una página sin galería ni visor. Los reemplazos HD conservan los mismos nombres y no requieren cambiar las rutas. Conviene regenerar al terminar el proceso de reemplazo para actualizar dimensiones y nuevas capturas.

## Diseño e interacción

- Los primeros seis trabajos son destacados a ancho completo y 86svh en escritorio, 88svh en móvil. El panel completo enlaza a su página. El texto usa un velo inferior; los carteles y avances se recortan únicamente en estos paneles para cubrir la pantalla.
- Los otros 16 alternan pares 7/5 y 5/7 y piezas de ancho completo. Los verticales mantienen su proporción y encuadre; Londres vertical y Human in the Loop acompañan a horizontales. Los dos procesos cierran como un díptico vertical. En móvil todo se apila y las imágenes llegan a los bordes.
- El filtro conserva el orden y recompone las filas para evitar huecos. El control «Pausar avances» persiste al filtrar.
- Un solo avance se reproduce a la vez. Los destacados arrancan al estar suficientemente visibles en cualquier pantalla. Los demás lo hacen con cursor/foco en escritorio o visibilidad en móvil. No se descargan antes del primer uso. Se pausan al salir, ocultar la pestaña o abrir el reel.
- `prefers-reduced-motion` desactiva reproducción automática y animaciones. El visitante puede reproducir el reel explícitamente.
- Cada página empieza con video y controles nativos, sin autoplay y con sonido habilitado al reproducir. Los horizontales ocupan todo el ancho; los verticales se centran y mantienen su proporción incluso cuando el ancho del teléfono limita su altura.
- Las capturas se cargan de forma diferida, con dimensiones explícitas. El visor usa diálogo de ventana completa, flechas, teclado (izquierda, derecha, Inicio, Fin y Escape) y deslizamiento horizontal. Al cerrar devuelve el foco al fotograma. Sin JS, cada captura sigue siendo un enlace a su JPG.
- `index.html#trabajo/<slug>` redirige a la página propia. `#reel` conserva el modal del reel. Los enlaces de trabajo admiten abrir en pestaña nueva.

La portada, barra, familia tipográfica, paleta, logo y contenido de servicios, proceso y contacto se conservaron. La familia usa Avenir Next y alternativas locales; no descarga fuentes externas. El formulario solo prepara un mensaje para WhatsApp: el visitante decide enviarlo.

## Comprobar

```sh
node --test revision/*.test.mjs
node revision/verificar-estatico.mjs
node revision/verificar-navegador.mjs
```

Las dos primeras órdenes corren sin navegador. La última usa Playwright y Chromium instalados, inicia su servidor en un subdirectorio para comprobar rutas relativas, prueba 390×844, 768×1024 y 1440×900, y captura índice completo, páginas horizontal y vertical y sus visores. Escribe `revision/resultado-navegador-ronda3.json` y archivos `revision/capturas/ronda3-*.png`. También comprueba los 22 videos originales. No instala paquetes ni envía mensajes; intercepta WhatsApp localmente.

Puedes indicar `PLAYWRIGHT_MODULE` y `CHROMIUM_PATH` si las instalaciones están en otra ruta. El script no debe correrse mientras otro proceso está reemplazando medios. Las imágenes deben inspeccionarse después; las pruebas no certifican por sí solas la estética ni el sonido físico.

`revision/preparar.mjs` es ahora un alias seguro del generador y `revision/captura-limpia.mjs` un alias del verificador de navegador. Las antiguas huellas de medios y capturas se conservan como evidencia histórica, sin usarlas para rechazar reemplazos HD autorizados.
