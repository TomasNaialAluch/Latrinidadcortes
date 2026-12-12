import { defineConfig } from 'astro/config';

// En esta compu no hay /api/chat: se reenvía al de la página publicada, así el chat local contesta.
// Ojo: es el bot real, y lo que se confirme queda anotado en Mi Reparto.
// Con CHAT_LOCAL se usa el bot de esta compu (Reparto-1: node functions/scripts/chat-local.js), sin datos reales.
const proxy = { '/api': { target: process.env.CHAT_LOCAL || 'https://frigorificolatrinidad.com.ar', changeOrigin: true } };

export default defineConfig({
  vite: { server: { proxy }, preview: { proxy } },
});
