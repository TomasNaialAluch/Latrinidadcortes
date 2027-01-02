import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// El agregado de la app de clientes (src/clientes.js), en un solo archivo al lado de "Mi cuenta". Lo llama armar.mjs.
const aca = (r) => fileURLToPath(new URL(r, import.meta.url));
export default defineConfig({
  root: aca('.'),
  publicDir: false,
  define: { 'import.meta.env.VITE_APP_INSTALADA': '"1"' },
  build: {
    outDir: aca('./www/clientes'), emptyOutDir: false, target: 'chrome100',
    lib: { entry: aca('./src/clientes.js'), formats: ['es'], fileName: () => 'celular.js' },
  },
});
