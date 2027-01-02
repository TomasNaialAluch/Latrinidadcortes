import { expect, test, vi } from 'vitest';

vi.mock('./celular', () => ({ Celular: {} }));
const { conTodoAdentro } = await import('./imprimir');

test('la hoja para imprimir lleva adentro el logo y las letras, y no toca lo demás', async () => {
  const html = `<style>src:url(https://localhost/a.woff2)</style><img src="https://localhost/a.woff"><p>https://otra.com/x</p>`;
  const r = await conTodoAdentro(html, 'https://localhost', async (u) => `data:${u.slice(-5)}`);
  expect(r).toBe('<style>src:url(data:woff2)</style><img src="data:.woff"><p>https://otra.com/x</p>');
});
