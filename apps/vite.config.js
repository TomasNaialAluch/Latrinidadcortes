import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Arma la app de gerentes o la de operarios (APP). La de clientes sale de la página, con Astro: ver armar.mjs.
const aca = (r) => fileURLToPath(new URL(r, import.meta.url));
const definir = (v) => JSON.stringify(v || '');
const APP = process.env.APP || 'gerentes';

export default defineConfig({
  root: aca('.'),
  publicDir: aca('../app-chofer/public'), // el logo
  esbuild: { jsx: 'automatic' },
  plugins: [{ name: 'que-app', transformIndexHtml: { order: 'pre', handler: (html) => html.replace('%APP%', APP) } }],
  define: {
    'import.meta.env.VITE_APP_INSTALADA': definir('1'),
    'import.meta.env.VITE_PRUEBA': definir(process.env.PUBLIC_PRUEBA),
    'import.meta.env.VITE_PRUEBA_COMPU': definir(process.env.PRUEBA_COMPU),
    'process.env.NODE_ENV': definir('production'),
  },
  resolve: {
    dedupe: ['react', 'react-dom', 'react-router-dom', 'firebase'],
    // Dentro de una app, window.print() no hace nada: lo que Mi Reparto manda a imprimir pasa por Android.
    alias: [{ find: /^.*\/utils\/impresion\/imprimir(\.js)?$/, replacement: aca('./src/imprimir.js') }],
  },
  server: { fs: { allow: [aca('..')] } },
  build: { outDir: aca(`./www/${APP}`), emptyOutDir: true, target: 'chrome100', chunkSizeWarningLimit: 1500 },
});
