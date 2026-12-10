import './seguimiento.js';
import { mediaURL, workURL, duration, getJSON, whatsappURL } from './datos.js';
export { mediaURL, workURL, duration, getJSON, whatsappURL };
const root = new URL('../', import.meta.url);
export const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

// :focus-visible por sí solo puede heredar la modalidad de teclado tras focus().
// Revelamos el salto únicamente durante el foco que sigue a Tab/Shift+Tab.
let skipTabPending = false;
let skipTabTimer;
document.addEventListener('keydown', event => {
  skipTabPending = event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey;
  clearTimeout(skipTabTimer);
  skipTabTimer = setTimeout(() => { skipTabPending = false; }, 0);
}, true);
document.addEventListener('focusin', event => {
  if (event.target.matches?.('.skip-link')) {
    if (skipTabPending) event.target.setAttribute('data-keyboard-focus', '');
    else event.target.removeAttribute('data-keyboard-focus');
  }
  skipTabPending = false;
}, true);
document.addEventListener('focusout', event => {
  if (event.target.matches?.('.skip-link')) event.target.removeAttribute('data-keyboard-focus');
}, true);
document.addEventListener('pointerdown', () => {
  skipTabPending = false;
  document.querySelectorAll('.skip-link').forEach(link => link.removeAttribute('data-keyboard-focus'));
}, true);

export async function initContact() {
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
  try {
    const config = await getJSON('config.json');
    document.querySelectorAll('[data-contact="whatsapp"]').forEach(el => { el.href = whatsappURL(config); });
    document.querySelectorAll('[data-contact="correo"]').forEach(el => {
      el.href = `mailto:${config.correo}`;
      el.textContent = config.correo;
    });
    document.querySelectorAll('[data-contact="instagram"]').forEach(el => {
      if (!config.instagram.trim()) return;
      const value = config.instagram.trim();
      const url = value.startsWith('https://') ? new URL(value) : new URL(`https://www.instagram.com/${value.replace(/^@/, '')}/`);
      if (!['instagram.com', 'www.instagram.com'].includes(url.hostname)) return;
      el.href = url.href;
      el.hidden = false;
    });
    document.querySelectorAll('form button[type="submit"]').forEach(el => { el.disabled = false; });
    return config;
  } catch {
    document.querySelectorAll('[data-config-error]').forEach(el => { el.hidden = false; });
    return null;
  }
}

export async function copyLink(url, button, status, container) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Sin portapapeles');
    await navigator.clipboard.writeText(url);
    status.textContent = 'Enlace copiado.';
  } catch {
    let fallback = container.querySelector('.copy-fallback');
    if (!fallback) {
      fallback = document.createElement('div');
      fallback.className = 'copy-fallback';
      const label = document.createElement('label');
      label.textContent = 'Selecciona y copia el enlace:';
      const input = document.createElement('input');
      input.readOnly = true;
      input.setAttribute('aria-label', 'Enlace del trabajo');
      label.append(input);
      fallback.append(label);
      container.append(fallback);
    }
    const input = fallback.querySelector('input');
    input.value = url;
    input.focus();
    input.select();
    status.textContent = 'Puedes copiar el enlace del campo seleccionado.';
  }
}

export function createPlayer(onClose = () => {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'player-dialog';
  dialog.id = 'work-player';
  dialog.setAttribute('aria-labelledby', 'player-title');
  dialog.setAttribute('aria-describedby', 'player-description');
  dialog.innerHTML = `<button class="player-close" type="button" aria-label="Cerrar reproductor">Cerrar <span aria-hidden="true">×</span></button><div class="player-panel"><video class="player-video" controls playsinline preload="none" aria-label="Reproductor del trabajo"></video><div class="player-caption"><div><p class="player-type"></p><h2 id="player-title"></h2><p id="player-description" class="player-description"></p></div><div class="player-tools"><button type="button" data-copy>Copiar enlace ↗</button><a data-page>Ver página del trabajo ↗</a></div></div><p class="player-status" role="status" aria-live="polite"></p></div>`;
  document.body.append(dialog);
  const video = dialog.querySelector('video');
  const status = dialog.querySelector('.player-status');
  const pageLink = dialog.querySelector('[data-page]');
  const copyButton = dialog.querySelector('[data-copy]');
  let current, previousFocus;
  let session = 0;

  function open(work, activator) {
    if (dialog.open && current?.slug === work.slug) return;
    const opening = ++session;
    current = work;
    if (!dialog.open) {
      previousFocus = activator || document.activeElement;
      document.querySelectorAll('video').forEach(item => { if (item !== video) item.pause(); });
    }
    dialog.querySelector('#player-title').textContent = work.titulo;
    dialog.querySelector('.player-type').textContent = `${work.etiqueta}${work.duracion ? ` · ${duration(work.duracion)}` : ''}`;
    dialog.querySelector('.player-description').textContent = work.descripcion;
    video.poster = mediaURL(`${work.slug}.jpg`);
    video.src = mediaURL(`${work.slug}.mp4`);
    video.muted = false;
    video.volume = 1;
    status.textContent = work.audio === false ? 'La pieza original no incluye pista de audio.' : '';
    pageLink.hidden = work.slug === 'reel';
    pageLink.href = work.slug === 'reel' ? new URL('index.html', root).href : workURL(work.slug);
    dialog.querySelector('.copy-fallback')?.remove();
    if (!dialog.open) dialog.showModal();
    video.play().catch(() => {
      if (opening !== session || !dialog.open) return;
      status.textContent = 'Pulsa reproducir para comenzar el video.';
    });
  }

  function finishClose() {
    // close se despacha más tarde: nunca debe limpiar una apertura posterior.
    if (dialog.open || !current) return;
    const closed = current;
    current = null;
    session++;
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    onClose(closed);
  }
  function close() {
    if (dialog.open) dialog.close();
    finishClose();
  }
  dialog.querySelector('.player-close').addEventListener('click', close);
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('close', finishClose);
  copyButton.addEventListener('click', () => {
    const url = current.slug === 'reel' ? new URL('index.html#reel', root).href : workURL(current.slug);
    copyLink(url, copyButton, status, dialog.querySelector('.player-panel'));
  });
  return { open, close, get isOpen() { return dialog.open; } };
}

export function createCard(work, { prefix = '', index = 0, featured = false, editorial = false } = {}) {
  const card = document.createElement('a');
  card.className = `work-card${featured ? ' featured-work' : ''}${editorial ? ' editorial-work' : ''}`;
  card.href = workURL(work.slug);
  card.dataset.work = work.slug;
  card.dataset.type = work.tipo;
  card.setAttribute('aria-label', `${prefix}${work.titulo} — ${work.etiqueta}. Ver la pieza`);
  const ratio = work.aspecto || work.ancho / work.alto || 16 / 9;
  card.style.setProperty('--film-ratio', ratio);
  card.dataset.portrait = String(ratio < 1);
  const picture = document.createElement('div');
  picture.className = 'card-picture';
  if (work.medios?.cartel !== false) {
    const poster = document.createElement('img');
    poster.src = mediaURL(`${work.slug}.jpg`);
    poster.alt = `Fotograma de ${work.titulo}`;
    poster.width = work.ancho || 1920;
    poster.height = work.alto || 1080;
    poster.loading = 'lazy';
    poster.decoding = 'async';
    picture.append(poster);
  }
  const preview = document.createElement('video');
  preview.muted = true;
  preview.loop = true;
  preview.playsInline = true;
  preview.preload = 'none';
  preview.tabIndex = -1;
  preview.setAttribute('aria-hidden', 'true');
  if (work.medios?.avance !== false) preview.dataset.src = mediaURL(`${work.slug}-prev.mp4`);
  picture.append(preview);
  const caption = document.createElement('div');
  caption.className = 'card-caption';
  const copy = document.createElement('div');
  if (featured) {
    const number = document.createElement('span');
    number.className = 'feature-number';
    number.textContent = String(index + 1).padStart(2, '0');
    copy.append(number);
  }
  const title = document.createElement('h3');
  title.textContent = work.titulo;
  const type = document.createElement('p');
  type.textContent = `${work.etiqueta}${work.pendiente ? ' · Próximamente' : ''}`;
  const arrow = document.createElement('span');
  arrow.className = 'card-arrow';
  arrow.textContent = '↗';
  arrow.setAttribute('aria-hidden', 'true');
  copy.append(title, type);
  if (featured) {
    const description = document.createElement('p');
    description.className = 'feature-description';
    description.textContent = work.descripcion;
    copy.append(description);
  }
  caption.append(copy, arrow);
  card.append(picture, caption);
  return card;
}

// Un solo avance activo, seleccionado por área visible; los destacados no
// dependen del cursor. La sesión evita que un play() antiguo pise al siguiente.
export function initPreviews(scope, player) {
  const mobile = matchMedia('(hover: none), (pointer: coarse)');
  const cards = [...scope.querySelectorAll('.work-card')];
  const listeners = [];
  function listen(target, type, callback) {
    target.addEventListener(type, callback);
    listeners.push(() => target.removeEventListener(type, callback));
  }
  const visibility = new Map();
  let active = null, hovered = null, paused = false, session = 0;
  const stop = card => {
    const video = card.querySelector('video');
    video.previewRequest = null;
    video.pause();
    card.classList.remove('is-playing');
  };
  function stopAll() {
    session++;
    active = null;
    cards.forEach(stop);
  }
  function select() {
    if (paused || motion.matches || player.isOpen || document.hidden) { stopAll(); return; }
    const eligible = cards.filter(card => !card.hidden && visibility.get(card)?.visible && card.querySelector('video').dataset.src);
    const next = (eligible.includes(hovered) && hovered) || eligible
      .filter(card => card.classList.contains('featured-work') || mobile.matches)
      .sort((a,b) => visibility.get(b).area - visibility.get(a).area)[0] || null;
    if (next === active) return;
    stopAll();
    if (!next) return;
    active = next;
    const opening = ++session;
    const video = next.querySelector('video');
    const request = {};
    video.previewRequest = request;
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().then(() => {
      if (video.previewRequest !== request) return;
      if (opening === session && active === next) next.classList.add('is-playing');
      else if (active !== next) video.pause();
    }).catch(() => {
      if (video.previewRequest === request && opening === session) next.classList.remove('is-playing');
    });
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const card = entry.target.closest('.work-card');
      const visible = entry.isIntersecting && entry.intersectionRect.height >= Math.min(entry.boundingClientRect.height, window.innerHeight) * .45;
      visibility.set(card, {visible, area:entry.intersectionRect.height * entry.intersectionRect.width});
    }
    select();
  }, { threshold: [0,.1,.25,.45,.5,.6,.75,1] });
  cards.forEach(card => {
    listen(card, 'pointerenter', () => { if (!mobile.matches) { hovered = card; select(); } });
    listen(card, 'pointerleave', () => { if (hovered === card) { hovered = null; select(); } });
    listen(card, 'focus', () => { hovered = card; select(); });
    listen(card, 'blur', () => { if (hovered === card) { hovered = null; select(); } });
    observer.observe(card.querySelector('.card-picture'));
  });
  listen(document, 'visibilitychange', select);
  listen(motion, 'change', select);
  listen(mobile, 'change', select);
  stopAll.refresh = select;
  stopAll.setPaused = value => { paused = value; select(); };
  stopAll.destroy = () => {
    stopAll();
    observer.disconnect();
    listeners.forEach(remove => remove());
  };
  return stopAll;
}
