import { defineConfig } from 'astro/config';

// En esta compu no hay /api/chat: se reenvía al de la página publicada, así el chat local contesta.
// Ojo: es el bot real, y lo que se confirme queda anotado en Mi Reparto.
// En la versión de prueba (PUBLIC_PRUEBA) no se reenvía nada, para no tocar datos reales.
// Con CHAT_LOCAL se usa el bot de esta compu (Reparto-1: node functions/scripts/chat-local.js), sin datos reales.
const proxy = process.env.PUBLIC_PRUEBA ? {} : { '/api': { target: process.env.CHAT_LOCAL || 'https://frigorificolatrinidad.com.ar', changeOrigin: true } };

export default defineConfig({
  devToolbar: { enabled: !process.env.PUBLIC_PRUEBA }, // en el celular tapa los botones de abajo
  vite: {
    // Un solo interruptor para las dos partes: lo que viene de Mi Reparto (mireparto-react) lo lee como VITE_PRUEBA.
    define: { 'import.meta.env.VITE_PRUEBA': JSON.stringify(process.env.PUBLIC_PRUEBA || '') },
    resolve: { dedupe: ['react', 'react-dom', 'react-router-dom', 'firebase'] },
    // Al desarrollar: Mi Reparto se usa tal cual, y las librerías que comparten se preparan juntas (si no, habría dos Firebase).
    optimizeDeps: {
      exclude: ['mireparto-react'],
      include: [
        'firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/functions', 'firebase/storage',
        'react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom/client', 'react-router-dom', 'html-to-image', 'jspdf',
      ],
    },
    server: { proxy }, preview: { proxy },
  },
});
