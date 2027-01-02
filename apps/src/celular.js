// Lo que las apps le piden a Android: guardar y mandar archivos, imprimir y el botón "atrás". Lo usan las tres.
import { App } from '@capacitor/app';
import { registerPlugin } from '@capacitor/core';
import { tomarEnvio } from '../../src/equipo/envio';

export const Celular = registerPlugin('Celular'); // android/.../CelularPlugin.java

const enBase64 = (blob) => new Promise((ok, mal) => {
  const l = new FileReader();
  l.onload = () => ok(String(l.result).split(',')[1]);
  l.onerror = () => mal(l.error);
  l.readAsDataURL(blob);
});

const entregar = async (url, nombre) => {
  const envio = tomarEnvio();
  try {
    const blob = await (await fetch(url)).blob();
    const archivo = { nombre, mime: blob.type || 'application/octet-stream', datos: await enBase64(blob) };
    // Las imágenes van a las fotos del celular. Lo demás (el PDF de un comprobante) se manda por donde la persona elija.
    if (archivo.mime.startsWith('image/')) await Celular.guardarImagen(archivo);
    else await Celular.compartir({ ...archivo, ...envio });
  } catch (e) {
    console.error('No se pudo entregar el archivo:', e);
    Celular.avisar({ texto: 'No se pudo. Probá de nuevo.' }).catch(() => {});
  }
};

/** En una app los archivos no se "bajan" como en el navegador: se los recibe acá y se le pasan a Android. */
export const recibirDescargas = () => {
  const clic = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function click() {
    if (this.download && this.href.startsWith('blob:')) void entregar(this.href, this.download);
    else clic.call(this);
  };
};

/** `volver` hace lo que corresponda y devuelve false si ya está en la primera pantalla: ahí la app queda atrás, sin cerrarse. */
export const alTocarAtras = (volver) => App.addListener('backButton', () => { if (!volver()) App.minimizeApp(); });
