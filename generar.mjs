// Genera las páginas estáticas y actualiza metadatos con lectura de medios. El sitio publicado no necesita ejecutar Node.
import { readFile, writeFile, mkdir, readdir, unlink, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = new URL('./', import.meta.url);
const trabajos = JSON.parse(await readFile(new URL('trabajos.json', root), 'utf8'));
const config = JSON.parse(await readFile(new URL('config.json', root), 'utf8'));
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const duration = value => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
const base = config.web.replace(/\/?$/, '/');
const publicURL = path => new URL(path, base).href;
// Validar antes de escribir o limpiar páginas.
if (!trabajos.length || new Set(trabajos.map(w => w.slug)).size !== trabajos.length) throw new Error('Catálogo vacío o slugs duplicados');
for (const work of trabajos) if (!/^[a-z0-9-]+$/.test(work.slug)) throw new Error(`Slug no válido: ${work.slug}`);
async function exists(file) {
  try { return (await stat(file)).isFile(); } catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}
function probe(file) {
  return JSON.parse(execFileSync('ffprobe', ['-v','error','-show_entries','stream=codec_type,width,height,sample_aspect_ratio:format=duration','-of','json',fileURLToPath(file)], {encoding:'utf8'}));
}
for (const work of trabajos) {
  const file = new URL(`media/${work.slug}.mp4`, root);
  if (await exists(file)) {
    const data = probe(file), video = data.streams.find(s => s.codec_type === 'video');
    if (!video?.width || !video.height) throw new Error(`Video sin dimensiones: ${work.slug}`);
    const [sn, sd] = (video.sample_aspect_ratio || '1:1').split(':').map(Number);
    const sar = sn > 0 && sd > 0 ? sn / sd : 1;
    const ratio = video.width / video.height * sar;
    const near = [[16,9],[4,3],[4,5],[9,16],[2.35,1]].find(([w,h]) => Math.abs(w/h - ratio) < .015);
    Object.assign(work, {ancho:video.width,alto:video.height,aspecto:ratio,proporcion:near ? near.join(':') : `${video.width * sar}:${video.height}`,duracion:Number(Number(data.format.duration).toFixed(3)),audio:data.streams.some(s => s.codec_type === 'audio')});
    delete work.pendiente;
  } else {
    // No inventar metadatos si la entrega del medio sigue en curso.
    work.pendiente = true;
    console.warn(`Medio pendiente: ${work.slug}.mp4. Se leerá al regenerar.`);
  }
  work.medios = {
    video: await exists(file),
    cartel: await exists(new URL(`media/${work.slug}.jpg`, root)),
    avance: await exists(new URL(`media/${work.slug}-prev.mp4`, root))
  };
  work.capturas = [];
  for (let n = 1; n <= 8; n++) {
    const name = `${String(n).padStart(2,'0')}.jpg`;
    const file = new URL(`media/capturas/${work.slug}/${name}`, root);
    if (!await exists(file)) continue;
    const image = probe(file).streams.find(s => s.width && s.height);
    if (!image) throw new Error(`Captura sin dimensiones: ${file}`);
    work.capturas.push({archivo:name,ancho:image.width,alto:image.height});
  }
}
await writeFile(new URL('trabajos.json', root), JSON.stringify(trabajos,null,2) + '\n');
await mkdir(new URL('trabajos/', root), { recursive: true });
for (const [index, work] of trabajos.entries()) {
  if (!/^[a-z0-9-]+$/.test(work.slug)) throw new Error(`Slug no válido: ${work.slug}`);
  const next = trabajos[(index + 1) % trabajos.length];
  const page = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#080808">
  <title>${escape(work.titulo)} — CLAVE</title>
  <meta name="description" content="${escape(work.descripcion)}">
  <link rel="canonical" href="${escape(publicURL(`trabajos/${work.slug}.html`))}">
  <meta property="og:type" content="video.other">
  <meta property="og:locale" content="es_DO">
  <meta property="og:site_name" content="${escape(config.nombre)}">
  <meta property="og:title" content="${escape(work.titulo)} — CLAVE">
  <meta property="og:description" content="${escape(work.descripcion)}">
  <meta property="og:url" content="${escape(publicURL(`trabajos/${work.slug}.html`))}">
  <meta property="og:image" content="${escape(publicURL(`media/${work.slug}.jpg`))}">
  <meta property="og:image:alt" content="Fotograma de ${escape(work.titulo)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="../img/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../css/estilos.css">
  <script type="module" src="../js/trabajo.js"></script>
</head>
<body data-slug="${escape(work.slug)}">
  <a class="skip-link" href="#pieza">Saltar al trabajo</a>
  <header class="site-header"><a class="brand" href="../index.html" aria-label="CLAVE, inicio"><img src="../img/logo-clave.svg" alt="CLAVE" width="112" height="40"></a><nav aria-label="Navegación principal"><a href="../index.html#trabajos">Trabajos</a><a href="../index.html#proceso">Cómo trabajamos</a><a class="nav-contact" href="../index.html#contacto">Contacto <span aria-hidden="true">↗</span></a></nav></header>
  <main class="detail-main" id="pieza">
    <div class="detail-stage${(work.aspecto || work.ancho/work.alto) < 1 ? ' detail-stage-portrait' : ''}"><video class="detail-video" style="--film-ratio:${work.aspecto || work.ancho/work.alto || 16/9}" ${work.medios.video ? `src="../media/${escape(work.slug)}.mp4"` : ''} ${work.medios.cartel ? `poster="../media/${escape(work.slug)}.jpg"` : ''} controls playsinline preload="none" aria-label="${escape(work.titulo)} — ${escape(work.etiqueta)}"></video></div>
    <div class="detail-info wrap">
      <a class="back-link" href="../index.html#trabajos"><span aria-hidden="true">←</span> Todos los trabajos</a>
      <div class="detail-top"><div><p class="eyebrow">${escape(work.etiqueta)}</p><h1 class="detail-title">${escape(work.titulo)}</h1><div class="detail-meta"><span>${work.duracion ? duration(work.duracion) : 'Por estrenar'}</span>${work.proporcion ? `<span aria-hidden="true">/</span><span>${escape(work.proporcion)}</span>` : ''}<span aria-hidden="true">/</span><span>Una pieza de CLAVE</span></div></div><span class="detail-index">${String(index + 1).padStart(2,'0')} / ${trabajos.length}</span></div>
      <div class="detail-bottom"><p class="detail-description">${escape(work.descripcion)}</p><div class="detail-actions"><button type="button" data-copy-detail>Copiar enlace ↗</button><a href="../index.html#contacto">Hagamos una pieza juntos ↗</a></div></div>
      <p class="detail-status" role="status" aria-live="polite">${work.pendiente ? 'Esta pieza se está preparando. Vuelve pronto.' : work.audio === false ? 'La pieza original no incluye pista de audio.' : ''}</p>
    </div>
    ${work.capturas.length ? `<section class="stills-section wrap" id="capturas" aria-labelledby="stills-title"><div class="stills-heading"><h2 id="stills-title">Dentro de la pieza.</h2><p class="eyebrow">Fotogramas / ${String(work.capturas.length).padStart(2,'0')}</p></div><div class="stills-gallery${work.alto>work.ancho?' stills-vertical':''}">${work.capturas.map((shot, i) => `<a class="still${i % 3 === 0 ? ' still-wide' : ''}" href="../media/capturas/${escape(work.slug)}/${shot.archivo}" data-still aria-label="Ampliar fotograma ${i+1} de ${escape(work.titulo)}"><img src="../media/capturas/${escape(work.slug)}/${shot.archivo}" alt="${escape(work.titulo)} · Fotograma ${i+1}" width="${shot.ancho}" height="${shot.alto}" loading="lazy" decoding="async"><span aria-hidden="true">${String(i+1).padStart(2,'0')} / ↗</span></a>`).join('')}</div></section>
    <dialog class="lightbox" data-lightbox aria-label="Fotogramas de ${escape(work.titulo)}"><button class="lightbox-close" type="button" aria-label="Cerrar capturas">Cerrar ×</button><button class="lightbox-prev" type="button" aria-label="Fotograma anterior">←</button><figure><img alt=""><figcaption role="status" aria-live="polite"></figcaption></figure><button class="lightbox-next" type="button" aria-label="Fotograma siguiente">→</button></dialog>` : ''}
    <a class="next-work" href="${escape(next.slug)}.html">${next.medios.cartel ? `<img src="../media/${escape(next.slug)}.jpg" alt="Fotograma de ${escape(next.titulo)}" width="${next.ancho || 1920}" height="${next.alto || 1080}" loading="lazy">` : ''}<div class="next-copy"><p class="eyebrow">Siguiente trabajo / ${escape(next.etiqueta)}</p><h2>${escape(next.titulo)}</h2><span aria-hidden="true">Ver la pieza ↗</span></div></a>
  </main>
  <section class="detail-contact wrap" aria-labelledby="detail-contact-title"><h2 id="detail-contact-title">¿Tu idea, en pantalla?</h2><a class="button button-primary" data-contact="whatsapp" target="_blank" rel="noopener noreferrer">Hablemos por WhatsApp <span aria-hidden="true">↗</span></a><p data-config-error hidden>No pudimos cargar el contacto. <a href="../index.html#contacto">Ir a Contacto</a></p></section>
  <footer class="site-footer wrap"><a class="brand" href="../index.html" aria-label="CLAVE, inicio"><img src="../img/logo-clave.svg" alt="CLAVE" width="112" height="40"></a><p>© <span data-year></span> CLAVE · República Dominicana</p><div class="footer-links"><a href="../index.html#trabajos">Trabajos</a><a href="../index.html#contacto">Contacto</a><a href="#pieza" aria-label="Volver arriba">↑</a></div></footer>
</body>
</html>
`;
  await writeFile(new URL(`trabajos/${work.slug}.html`, root), page);
}
const pages = new Set(trabajos.map(work => `${work.slug}.html`));
for (const name of await readdir(new URL('trabajos/', root))) {
  if (name.endsWith('.html') && !pages.has(name)) await unlink(new URL(`trabajos/${name}`, root));
}
// Los bots de redes no ejecutan JavaScript: escribimos sus metadatos al generar.
const indexFile = new URL('index.html', root);
let index = await readFile(indexFile, 'utf8');
index = index.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${escape(publicURL('media/reel.jpg'))}">`);
index = index.replace(/\n  <(?:meta property="og:url"|link rel="canonical")[^>]+>/g, '');
index = index.replace('  <meta property="og:locale"', `  <link rel="canonical" href="${escape(base)}">\n  <meta property="og:url" content="${escape(base)}">\n  <meta property="og:locale"`);
await writeFile(indexFile, index);
console.log(`${trabajos.length} páginas de trabajo generadas. Metadatos del índice actualizados.`);
