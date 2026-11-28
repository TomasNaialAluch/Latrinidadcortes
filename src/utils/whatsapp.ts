import site from '../data/site.json';

export function whatsappLink(message = ''): string {
  const number = site.whatsapp.replace(/\D/g, '');
  if (!number) return '';
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${number}${text}`;
}
