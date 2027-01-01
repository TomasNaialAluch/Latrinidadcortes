import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const definir = (v) => JSON.stringify(v || '');

// La app lleva adentro las pantallas del chofer (../src/equipo) y lo compartido de Mi Reparto: abre aunque no haya señal.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  esbuild: { jsx: 'automatic' },
  define: {
    'import.meta.env.VITE_APP_CHOFER': definir('1'), // guarda en el celular lo que se anota sin señal
    'import.meta.env.VITE_PRUEBA': definir(process.env.PUBLIC_PRUEBA),
    'import.meta.env.VITE_PRUEBA_COMPU': definir(process.env.PRUEBA_COMPU), // la dirección de la compu, para probar en un celular
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'production'),
  },
  resolve: { dedupe: ['react', 'react-dom', 'react-router-dom', 'firebase'] },
  server: { fs: { allow: [raiz] } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'chrome100', chunkSizeWarningLimit: 1500 },
});
