import { defineConfig } from 'vitest/config';

// Lo que se comparte con Mi Reparto viene sin compilar: pasa por Vite igual que en la página.
export default defineConfig({ test: { server: { deps: { inline: ['mireparto-react'] } } } });
