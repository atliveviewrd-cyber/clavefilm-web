import { initContact, copyLink, workURL } from './compartido.js';
initContact();
const button = document.querySelector('[data-copy-detail]');
const status = document.querySelector('.detail-status');
button.addEventListener('click', () => copyLink(workURL(document.body.dataset.slug), button, status, document.querySelector('.detail-bottom')));
const video = document.querySelector('.detail-video');
video.addEventListener('error', () => { status.textContent = 'No pudimos cargar el video. Recarga la página para intentarlo de nuevo.'; });

const dialog = document.querySelector('[data-lightbox]');
if (dialog) {
  const shots = [...document.querySelectorAll('[data-still]')];
  const image = dialog.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  const previous = dialog.querySelector('.lightbox-prev');
  const next = dialog.querySelector('.lightbox-next');
  let index = 0, activator, gesture;
  function show(value) {
    index = (value + shots.length) % shots.length;
    const thumb = shots[index].querySelector('img');
    image.src = shots[index].href;
    image.alt = thumb.alt;
    image.width = Number(thumb.getAttribute('width'));
    image.height = Number(thumb.getAttribute('height'));
    caption.textContent = `${String(index+1).padStart(2,'0')} / ${String(shots.length).padStart(2,'0')} · ${document.querySelector('h1').textContent}`;
  }
  function finishClose() {
    if (dialog.open) return;
    image.removeAttribute('src');
    gesture = null;
    activator?.focus({preventScroll:true});
    activator = null;
  }
  function close() { dialog.close(); finishClose(); }
  shots.forEach((shot,i) => shot.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    activator = shot;
    video.pause();
    show(i);
    dialog.showModal();
  }));
  previous.hidden = next.hidden = shots.length < 2;
  previous.addEventListener('click', () => show(index-1));
  next.addEventListener('click', () => show(index+1));
  dialog.querySelector('.lightbox-close').addEventListener('click', close);
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('close', finishClose);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(index-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(index+1); }
    if (event.key === 'Home') { event.preventDefault(); show(0); }
    if (event.key === 'End') { event.preventDefault(); show(shots.length-1); }
  });
  image.draggable = false;
  image.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return;
    gesture = {x:event.clientX,y:event.clientY,id:event.pointerId};
    image.setPointerCapture(event.pointerId);
  });
  image.addEventListener('pointerup', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX-gesture.x, dy = event.clientY-gesture.y;
    gesture = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)*1.5) show(index+(dx<0?1:-1));
  });
  image.addEventListener('pointercancel', () => { gesture = null; });
  image.addEventListener('error', () => { caption.textContent = 'No pudimos cargar este fotograma. Usa las flechas para continuar.'; });
}
