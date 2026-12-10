import { getJSON, initContact, createPlayer, createCard, initPreviews, whatsappURL, motion, mediaURL, workURL } from './compartido.js';
import { projectMessage } from './datos.js';

const hero = document.querySelector('#hero-video');
const heroToggle = document.querySelector('#hero-toggle');
let heroVisible = true;
let userPaused = false;
let returnHash = '#trabajos';
let stopPreviews = () => {};
const reel = {slug:'reel',titulo:'El reel de CLAVE',etiqueta:'Demo reel',descripcion:'Cine publicitario hecho con inteligencia artificial y oficio de rodaje.'};
const player = createPlayer(() => {
  if (location.hash.startsWith('#trabajo/') || location.hash === '#reel') history.replaceState(null, '', `${location.pathname}${location.search}${returnHash}`);
  resumeHero();
  stopPreviews.refresh?.();
});

function resumeHero() {
  if (heroVisible && !userPaused && !motion.matches && !player.isOpen && !document.hidden) {
    if (!hero.hasAttribute('src')) hero.src = mediaURL('reel.mp4?v=4');
    hero.play().catch(() => {});
  }
}
function syncHeroButton() {
  const paused = hero.paused;
  heroToggle.setAttribute('aria-label', paused ? 'Reproducir video de fondo' : 'Pausar video de fondo');
  heroToggle.replaceChildren(document.createTextNode(paused ? 'Reproducir ' : 'Pausar '));
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = paused ? '▷' : 'Ⅱ';
  heroToggle.append(icon);
}
hero.addEventListener('pause', syncHeroButton);
hero.addEventListener('play', syncHeroButton);
heroToggle.addEventListener('click', () => {
  userPaused = !hero.paused;
  if (userPaused) hero.pause();
  else {
    if (!hero.hasAttribute('src')) hero.src = mediaURL('reel.mp4?v=4');
    hero.play().catch(() => {});
  }
});
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  if (heroVisible) resumeHero();
  else hero.pause();
}, { threshold: 0.05 }).observe(document.querySelector('.hero'));
motion.addEventListener('change', () => { if (motion.matches) hero.pause(); else resumeHero(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) hero.pause(); else resumeHero(); });
syncHeroButton();

function openWork(work, activator) {
  stopPreviews();
  if (!location.hash.startsWith('#trabajo/') && location.hash !== '#reel') returnHash = location.hash || '#trabajos';
  const hash = work.slug === 'reel' ? '#reel' : `#trabajo/${work.slug}`;
  if (location.hash !== hash) history.pushState(null, '', hash);
  player.open(work, activator);
}
document.querySelector('[data-open-reel]').addEventListener('click', event => openWork(reel, event.currentTarget));

const configPromise = initContact();
const form = document.querySelector('#contact-form');
const feedback = document.querySelector('#form-feedback');
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const config = await configPromise;
  if (!config) { feedback.textContent = 'No pudimos cargar el contacto. Recarga la página para intentarlo de nuevo.'; return; }
  const fields = new FormData(form);
  const name = String(fields.get('nombre')).trim();
  const company = String(fields.get('empresa')).trim();
  const needs = String(fields.get('necesidad')).trim();
  if (!name || needs.length < 5) {
    feedback.textContent = 'Escribe tu nombre y cuéntanos un poco más sobre tu proyecto.';
    (!name ? form.elements.nombre : form.elements.necesidad).focus();
    return;
  }
  const message = projectMessage(config, { name, company, needs });
  const url = whatsappURL(config, message);
  const opened = window.open(url, '_blank');
  if (opened) {
    opened.opener = null;
    feedback.textContent = 'Tu mensaje está listo en WhatsApp. Envíalo cuando quieras.';
  } else {
    feedback.replaceChildren(document.createTextNode('Tu mensaje está listo. '));
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Abrir WhatsApp ↗';
    feedback.append(link);
  }
});

try {
  const works = await getJSON('trabajos.json');
  const bySlug = new Map(works.map(work => [work.slug, work]));
  const grid = document.querySelector('#work-grid');
  const featured = document.createElement('div');
  featured.className = 'featured-works';
  works.slice(0, 6).forEach((work,index) => featured.append(createCard(work,{index,featured:true})));
  const editorial = document.createElement('div');
  editorial.className = 'editorial-works';
  grid.append(featured, editorial);
  const rest = works.slice(6);
  function composeEditorial(type = 'todos') {
    const selected = rest.filter(work => type === 'todos' || work.tipo === type);
    editorial.replaceChildren();
    let rowIndex = 0;
    for (let i = 0; i < selected.length;) {
      const row = document.createElement('div');
      row.className = `editorial-row${rowIndex % 2 ? ' editorial-row-reverse' : ''}`;
      const work = selected[i], next = selected[i+1];
      const portrait = work => (work.aspecto || work.ancho/work.alto || 16/9) < 1;
      // Un plano de respiro entre pares. Los verticales siempre conservan su alto.
      const solo = !next || (rowIndex % 3 === 1 && selected.length-i > 4 && !portrait(work));
      if (solo) row.classList.add('editorial-row-wide');
      const pair = solo ? [work] : [work,next];
      if (!solo && portrait(work)) row.classList.add('editorial-row-portrait-first');
      if (!solo && portrait(next)) row.classList.add('editorial-row-portrait-last');
      for (const item of pair) row.append(createCard(item,{editorial:true}));
      editorial.append(row);
      i += pair.length;
      rowIndex++;
    }
  }
  composeEditorial();
  grid.setAttribute('aria-busy', 'false');
  const process = document.querySelector('#process-films');
  works.filter(work => work.tipo === 'proceso').forEach(work => process.append(createCard(work, { prefix: 'Ver el proceso: ' })));
  let disconnectPreviews = () => {};
  // Reconstruir el observador al recomponer las filas por filtro.
  function observePreviews() {
    disconnectPreviews();
    stopPreviews = initPreviews(document.querySelector('main'), player);
    disconnectPreviews = stopPreviews.destroy;
    stopPreviews.setPaused(document.querySelector('#previews-toggle').getAttribute('aria-pressed') === 'true');
  }
  observePreviews();
  document.querySelector('#previews-toggle').addEventListener('click', event => {
    const button = event.currentTarget;
    const paused = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(paused));
    button.textContent = paused ? 'Reproducir avances ▷' : 'Pausar avances Ⅱ';
    stopPreviews.setPaused(paused);
  });

  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => {
      stopPreviews();
      const type = button.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      let count = 0;
      featured.querySelectorAll('.work-card').forEach(card => {
        card.hidden = type !== 'todos' && card.dataset.type !== type;
        if (!card.hidden) count++;
      });
      composeEditorial(type);
      count += rest.filter(work => type === 'todos' || work.tipo === type).length;
      featured.hidden = ![...featured.children].some(card => !card.hidden);
      editorial.hidden = !editorial.children.length;
      observePreviews();
      document.querySelector('#filter-status').textContent = `${count} trabajos. Filtro: ${button.textContent.trim()}.`;
      document.querySelector('#work-count').textContent = type === 'todos' ? `${works.length} piezas. Una misma mirada.` : `${count} ${type === 'comercial' ? 'comerciales' : type === 'historia' ? 'historias' : 'piezas de proceso'}. Una misma mirada.`;
    });
  });

  function readHash() {
    if (location.hash === '#reel') { stopPreviews(); player.open(reel); return; }
    const slug = location.hash.startsWith('#trabajo/') ? location.hash.slice(9) : null;
    const work = bySlug.get(slug);
    if (work) { stopPreviews(); location.replace(workURL(work.slug)); }
    else {
      player.close();
      if (slug) document.querySelector('#filter-status').textContent = 'Ese trabajo no está disponible. Puedes elegir uno de la selección.';
    }
  }
  window.addEventListener('hashchange', readHash);
  readHash();
} catch {
  document.querySelector('#work-grid').setAttribute('aria-busy', 'false');
  document.querySelector('#work-error').hidden = false;
}
