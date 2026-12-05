const root = new URL('../', import.meta.url);
export const mediaURL = file => new URL(`media/${file}`, root).href;
export const workURL = slug => new URL(`trabajos/${slug}.html`, root).href;
export const duration = seconds => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
export async function getJSON(file) {
  const response = await fetch(new URL(file, root));
  if (!response.ok) throw new Error(`No se pudo leer ${file}: ${response.status}`);
  return response.json();
}
export function whatsappURL(config, message = '') {
  const digits = config.whatsapp.replace(/\D/g, '');
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}
export function projectMessage(config, { name, company, needs }) {
  return `Hola, ${config.nombre}. Soy ${name.trim()}${company.trim() ? `, de ${company.trim()}` : ''}.\n\n${needs.trim()}`;
}
