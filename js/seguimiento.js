// Seguimiento de Meta (pixel «Clave Films web»). Mide visitas y contactos para la publicidad.
const PIXEL = '2613285999185545';
if (!window.fbq && navigator.doNotTrack !== '1') {
  const fbq = window.fbq = function () { fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
  window._fbq = fbq; fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
  const s = document.createElement('script');
  s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.append(s);
  fbq('init', PIXEL);
  fbq('track', 'PageView');
  // Clic en WhatsApp, correo o Instagram = contacto.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[data-contact], a[href*="wa.me"], a[href*="api.whatsapp.com"]');
    if (link) fbq('track', 'Contact', { medio: link.dataset.contact || 'whatsapp' });
  }, true);
  // Formulario válido enviado = prospecto.
  document.addEventListener('submit', event => {
    if (event.target.id === 'contact-form' && event.target.checkValidity()) fbq('track', 'Lead');
  }, true);
}
