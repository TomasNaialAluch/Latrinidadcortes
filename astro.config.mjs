import { defineConfig } from 'astro/config';

// En esta compu no hay /api/chat: se reenvía al de la página publicada, así el chat local contesta.
// Ojo: es el bot real, y lo que se confirme queda anotado en Mi Reparto.
const proxy = { '/api': { target: 'https://frigorificolatrinidad.com.ar', changeOrigin: true } };

export default defineConfig({
  vite: { server: { proxy }, preview: { proxy } },
});
