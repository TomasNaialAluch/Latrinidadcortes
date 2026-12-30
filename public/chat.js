// Chat de pedidos de Frigorífico La Trinidad.
// Pide nombre y teléfono y habla con /api/chat, que Firebase Hosting manda a la función chatWeb.
// Los pedidos confirmados y lo que tenga que atender una persona llegan a la página Hoy de Mi Reparto.
(() => {
  'use strict';

  const ENDPOINT = '/api/chat';
  const CLAVE = 'lt_chat_sesion';
  const CLAVE_CONTACTO = 'lt_chat_contacto';
  // WhatsApp de la persona que atiende, con el saludo ya escrito para que el cliente solo mande.
  const PERSONA = '+54 9 11 5095-1681';
  const WHATSAPP = `https://wa.me/5491150951681?text=${encodeURIComponent('Hola, quiero hacer una consulta.')}`;
  const PIDE_PERSONA = /\b(habl\w*|comunic\w*|contact\w*|pasa(me|r)|atienda)\b.*\b(persona|alguien|humano|vendedor|encargado|asesor)\b|^(una )?(persona|humano|asesor)$/;
  const ESPERA_MAX_MS = 25000;
  const ROSITA = 'https://rosita-lista.web.app/';
  // Número que entiende el bot y cómo se muestra en la lista. 'minorista' lo contesta la página.
  const OPCIONES = [
    ['1', 'Hacer un pedido'], ['minorista', 'Pedidos minoristas (para tu casa)'], ['2', 'Solicitar presupuesto'], ['3', 'Horarios y ubicación'],
    ['4', 'Precios'], ['5', 'Promociones'], ['7', 'Hablar con una persona'],
  ];

  const nuevaSesion = () => {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return `w${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
  };
  const leerSesion = () => {
    let s = null;
    try { s = localStorage.getItem(CLAVE); } catch { /* sin almacenamiento: la sesión dura lo que dure la página */ }
    if (!s || !/^[A-Za-z0-9_-]{8,64}$/.test(s)) {
      s = nuevaSesion();
      try { localStorage.setItem(CLAVE, s); } catch { /* idem */ }
    }
    return s;
  };
  let sesion = leerSesion();

  const contactoValido = (c) => {
    const telefono = String(c?.telefono || '').trim();
    const digitos = telefono.replace(/\D/g, '');
    return String(c?.nombre || '').trim().length >= 2 && /^[\d\s()+-]{8,25}$/.test(telefono)
      && digitos.length >= 8 && digitos.length <= 15;
  };
  const leerContacto = () => {
    try {
      const c = JSON.parse(localStorage.getItem(CLAVE_CONTACTO));
      return contactoValido(c) ? c : null;
    } catch { return null; }
  };
  let contacto = leerContacto();

  const css = `
    .ltc-boton{position:fixed;right:20px;bottom:20px;z-index:9999;display:flex;align-items:center;justify-content:center;gap:14px;min-height:72px;padding:18px 38px;background:#202325;color:#fbfaf7;border:2px solid #fbfaf7;border-radius:2px;font:800 20px/1.2 Archivo,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;box-shadow:0 8px 28px rgba(0,0,0,.4);transition:background .2s ease,color .2s ease;animation:ltc-latido 1.8s ease-out 1s 4}
    .ltc-boton:hover{background:#fbfaf7;color:#202325;border-color:#202325}
    .ltc-boton svg{width:28px;height:28px;flex:none}
    @keyframes ltc-latido{0%{box-shadow:0 8px 28px rgba(0,0,0,.4),0 0 0 0 rgba(169,182,186,.95)}100%{box-shadow:0 8px 28px rgba(0,0,0,.4),0 0 0 20px rgba(169,182,186,0)}}
    @media (max-width:600px){.ltc-boton{left:12px;right:12px;bottom:12px}body{padding-bottom:96px}}
    @media (prefers-reduced-motion:reduce){.ltc-boton{animation:none}}
    .ltc-panel{position:fixed;right:16px;bottom:16px;z-index:10000;width:min(390px,calc(100vw - 24px));height:min(620px,calc(100vh - 32px));background:#e8e5de;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.35);display:none;flex-direction:column;overflow:hidden;font:15px/1.4 Archivo,system-ui,sans-serif;color:#202325}
    .ltc-panel.ltc-abierto{display:flex}
    @media (max-width:600px){.ltc-panel{inset:0;width:auto;height:auto;border-radius:0}}
    .ltc-cab{background:#202325;color:#fbfaf7;padding:10px 12px;display:flex;align-items:center;gap:10px}
    .ltc-avatar{flex:none;width:40px;height:40px;border-radius:50%;background:#a9b6ba;color:#202325;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px}
    .ltc-quien{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.25}
    .ltc-quien strong{font-size:15px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ltc-quien span{font-size:12px;color:#a9b6ba}
    .ltc-icono{flex:none;width:36px;height:36px;border:0;border-radius:50%;background:transparent;color:#fbfaf7;font:20px/1 system-ui,sans-serif;cursor:pointer}
    .ltc-icono:hover{background:rgba(255,255,255,.16)}
    .ltc-agrandar{display:flex;align-items:center;justify-content:center}
    .ltc-agrandar svg{width:18px;height:18px}
    /* Vista ampliada (compu y tablet): una ventana centrada, más grande que el chat chico, sobre un fondo oscuro. */
    .ltc-fondo{display:none;position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55)}
    @media (min-width:601px){
      .ltc-panel.ltc-grande{inset:0;margin:auto;width:min(720px,calc(100vw - 48px));height:min(820px,calc(100vh - 48px))}
      .ltc-panel.ltc-abierto.ltc-grande ~ .ltc-fondo{display:block}
      .ltc-grande .ltc-filas{max-height:max(300px,45vh)}
    }
    /* En el celular el chat ya ocupa toda la pantalla: el botón no hace falta. */
    @media (max-width:600px){.ltc-agrandar{display:none}}
    .ltc-msgs{flex:1;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:6px;background:#e8e5de radial-gradient(#d3cfc5 1.2px,transparent 1.3px) 0 0/18px 18px}
    .ltc-m{position:relative;align-self:flex-start;max-width:84%;padding:7px 10px 4px;border-radius:0 8px 8px 8px;background:#fff;box-shadow:0 1px 1px rgba(0,0,0,.14);white-space:pre-wrap;word-break:break-word}
    .ltc-m::before{content:'';position:absolute;top:0;left:-8px;border-top:8px solid #fff;border-left:8px solid transparent}
    .ltc-m.ltc-yo{align-self:flex-end;background:#d3e2e7;border-radius:8px 0 8px 8px}
    .ltc-m.ltc-yo::before{left:auto;right:-8px;border-top-color:#d3e2e7;border-left:0;border-right:8px solid transparent}
    .ltc-m.ltc-esperando{color:#4a5a60;font-style:italic;padding-bottom:7px}
    .ltc-hora{display:block;text-align:right;font-size:11px;line-height:1.3;color:#6a777c}
    .ltc-lista{display:flex;flex-direction:column;margin:8px -10px 0;white-space:normal}
    .ltc-lista button{border:0;border-top:1px solid #d8d5cd;background:transparent;color:#2f6475;padding:12px 14px;text-align:center;font:700 15px/1.3 Archivo,system-ui,sans-serif;cursor:pointer}
    .ltc-lista button:hover{background:#eef4f6}
    .ltc-lista a.ltc-wsp{display:block;border-top:1px solid #d8d5cd;background:#1f7a45;color:#fff;padding:14px;text-align:center;text-decoration:none;font:800 16px/1.3 Archivo,system-ui,sans-serif}
    .ltc-lista a.ltc-rosita{display:block;border-top:1px solid #d8d5cd;background:#8c2f4a;color:#fff;padding:14px;text-align:center;text-decoration:none;font:800 16px/1.3 Archivo,system-ui,sans-serif}
    .ltc-lista button:disabled{opacity:.55;cursor:not-allowed}
    .ltc-m.ltc-precios{align-self:stretch;max-width:100%;padding:10px;white-space:normal;flex:none}
    .ltc-precios h4{margin:0 0 8px;font-size:14px;font-weight:800}
    .ltc-precios input{box-sizing:border-box;width:100%;border:1px solid #d8d5cd;border-radius:18px;padding:8px 13px;font:16px Archivo,system-ui,sans-serif;color:#202325;background:#fff}
    .ltc-filtros{display:flex;gap:6px;overflow-x:auto;padding:8px 0}
    .ltc-filtros button{flex:none;border:1px solid #d8d5cd;border-radius:999px;background:#fff;color:#202325;padding:5px 11px;font:600 12px/1.3 Archivo,system-ui,sans-serif;cursor:pointer}
    .ltc-filtros button[aria-pressed="true"]{background:#202325;border-color:#202325;color:#fbfaf7}
    .ltc-filas{max-height:300px;overflow-y:auto}
    .ltc-grupo{position:sticky;top:0;background:#e8e5de;padding:5px 8px;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
    .ltc-fila{display:flex;justify-content:space-between;gap:12px;padding:7px 8px;border-bottom:1px solid #eeece6}
    .ltc-fila b{white-space:nowrap}
    .ltc-vacio{padding:10px 8px;color:#4a5a60}
    .ltc-giro{flex:none;width:16px;height:16px;border:2px solid #d8d5cd;border-top-color:#202325;border-radius:50%;animation:ltc-girar .7s linear infinite}
    .ltc-cargando{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:14px;font-weight:800}
    .ltc-hueso{border-radius:4px;background:linear-gradient(100deg,#eae7e0 35%,#f7f5f1 50%,#eae7e0 65%) 0 0/300% 100%;animation:ltc-brillo 1.3s ease-in-out infinite}
    .ltc-hueso-buscar{height:37px;border-radius:18px}
    .ltc-hueso-filtros{display:flex;gap:6px;padding:8px 0}
    .ltc-hueso-filtros i{width:70px;height:27px;border-radius:999px}
    .ltc-hueso-fila{display:flex;justify-content:space-between;padding:11px 8px;border-bottom:1px solid #eeece6}
    .ltc-hueso-fila i{height:12px}
    @keyframes ltc-girar{to{transform:rotate(360deg)}}
    @keyframes ltc-brillo{0%{background-position:100% 0}100%{background-position:0 0}}
    @media (prefers-reduced-motion:reduce){.ltc-giro{animation-duration:2s}.ltc-hueso{animation:none}}
    .ltc-atajos{display:flex;gap:6px;overflow-x:auto;padding:6px 10px;flex:none}
    .ltc-atajos button{flex:none;border:0;border-radius:999px;background:#fff;color:#202325;box-shadow:0 1px 2px rgba(0,0,0,.16);padding:7px 13px;font:600 13px/1.3 Archivo,system-ui,sans-serif;cursor:pointer}
    .ltc-atajos button:hover{background:#d3e2e7}
    .ltc-sugerencias{display:flex;flex-direction:column;flex:none;max-height:190px;overflow-y:auto;margin:0 10px 2px;background:#fff;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,.2)}
    .ltc-sugerencias button{flex:none;border:0;border-bottom:1px solid #eeece6;background:transparent;color:#202325;padding:11px 16px;text-align:left;font:600 15px/1.3 Archivo,system-ui,sans-serif;cursor:pointer}
    .ltc-sugerencias button:hover,.ltc-sugerencias button[aria-selected="true"]{background:#d3e2e7}
    .ltc-form{display:flex;align-items:flex-end;gap:8px;padding:4px 10px 8px}
    .ltc-form textarea{flex:1;min-width:0;height:46px;max-height:120px;resize:none;border:0;border-radius:23px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.16);padding:12px 16px;font:16px/1.35 Archivo,system-ui,sans-serif;color:#202325}
    .ltc-form button{flex:none;width:46px;height:46px;border:0;border-radius:50%;background:#202325;color:#fbfaf7;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .ltc-form button svg{width:22px;height:22px}
    .ltc-form button:disabled,.ltc-form textarea:disabled{opacity:.55;cursor:not-allowed}
    .ltc-nota{font-size:11px;text-align:center;color:#4a5a60;padding:0 12px 8px}
    .ltc-nota a{color:#202325;font-weight:700}
    .ltc-panel [hidden]{display:none}
    .ltc-panel :focus-visible,.ltc-boton:focus-visible{outline:3px solid #8e9ca1;outline-offset:2px}
  `;
  const estilo = document.createElement('style');
  estilo.textContent = css;
  document.head.appendChild(estilo);

  const el = (tag, clase, texto) => {
    const nodo = document.createElement(tag);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
  };
  const svg = (tag, atributos) => {
    const nodo = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(atributos).forEach(([k, v]) => nodo.setAttribute(k, v));
    return nodo;
  };
  const dibujo = (trazo, atributos) => {
    const d = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', ...atributos });
    d.appendChild(svg('path', { d: trazo }));
    return d;
  };

  const boton = el('button', 'ltc-boton');
  boton.append(
    dibujo('M3 4h18v13H10l-5 4v-4H3zM7 9h10M7 12.500h7', { fill: 'none', stroke: 'currentColor', 'stroke-width': '2' }),
    'Hacé tu pedido'
  );
  boton.type = 'button';
  boton.setAttribute('aria-haspopup', 'dialog');

  const panel = el('div', 'ltc-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat de pedidos');

  const botonIcono = (signo, rotulo) => {
    const b = el('button', 'ltc-icono', signo);
    b.type = 'button';
    b.title = rotulo;
    b.setAttribute('aria-label', rotulo);
    return b;
  };
  const cab = el('div', 'ltc-cab');
  const avatar = el('span', 'ltc-avatar', 'LT');
  avatar.setAttribute('aria-hidden', 'true');
  const quien = el('div', 'ltc-quien');
  quien.append(el('strong', '', 'Frigorífico La Trinidad'), el('span', '', 'Asistente de pedidos'));
  const reiniciar = botonIcono('↻', 'Empezar una conversación nueva');
  const cerrar = botonIcono('✕', 'Cerrar el chat');
  const agrandar = botonIcono('', 'Ampliar el chat');
  agrandar.classList.add('ltc-agrandar');
  const ponerGrande = (si) => {
    panel.classList.toggle('ltc-grande', si);
    const rotulo = si ? 'Achicar el chat' : 'Ampliar el chat';
    agrandar.title = rotulo;
    agrandar.setAttribute('aria-label', rotulo);
    agrandar.replaceChildren(dibujo(
      si ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
      { fill: 'none', stroke: 'currentColor', 'stroke-width': '2' }
    ));
  };
  ponerGrande(false);
  agrandar.addEventListener('click', () => {
    ponerGrande(!panel.classList.contains('ltc-grande'));
    msgs.scrollTop = msgs.scrollHeight;
  });
  cab.append(avatar, quien, agrandar, reiniciar, cerrar);

  const msgs = el('div', 'ltc-msgs');
  msgs.setAttribute('role', 'log');
  msgs.setAttribute('aria-live', 'polite');

  const atajos = el('div', 'ltc-atajos');
  const form = el('form', 'ltc-form');
  // Varios renglones: los pedidos suelen escribirse un corte debajo del otro.
  const campo = el('textarea');
  campo.rows = 1;
  campo.setAttribute('aria-label', 'Tu mensaje');
  const enviar = el('button');
  enviar.type = 'submit';
  enviar.setAttribute('aria-label', 'Enviar');
  enviar.appendChild(dibujo('M3 20l18-8L3 4v6l12 2-12 2z', { fill: 'currentColor' }));
  form.append(campo, enviar);

  const nota = el('div', 'ltc-nota', 'Usamos tus datos solo para tu pedido. ¿Preferís una persona? ');
  const enlace = el('a', '', 'WhatsApp');
  enlace.href = WHATSAPP;
  enlace.target = '_blank';
  enlace.rel = 'noopener';
  nota.appendChild(enlace);
  const sugerencias = el('div', 'ltc-sugerencias');
  sugerencias.setAttribute('role', 'listbox');
  sugerencias.setAttribute('aria-label', 'Productos');
  sugerencias.hidden = true;
  panel.append(cab, msgs, atajos, sugerencias, form, nota);
  const fondo = el('div', 'ltc-fondo');
  // Tocar fuera de la ventana ampliada vuelve al chat chico.
  fondo.addEventListener('click', () => agrandar.click());
  document.body.append(boton, panel, fondo);

  // ── Lista de productos mientras se escribe, como las etiquetas en una red social ──
  // Los nombres los pone la página (BaseLayout.astro) desde su lista de productos.
  const PRODUCTOS = Array.isArray(window.LT_PRODUCTOS) ? window.LT_PRODUCTOS : [];
  const OTRAS_FORMAS = { pecho: 'pechito', karre: 'carre', churrasco: 'churrasquito', manito: 'patita' };
  const sinTildes = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let marcada = -1; // la elegida con las flechas; -1: Enter envía el mensaje
  let desde = 0; // dónde empieza en el texto lo que se va a reemplazar

  const ocultarSugerencias = () => {
    sugerencias.hidden = true;
    sugerencias.replaceChildren();
    marcada = -1;
  };

  /** Productos que empiezan como `escrito` (el nombre entero o alguna de sus palabras). */
  const parecidos = (escrito) => {
    const base = sinTildes(escrito);
    if (base.length < 2) return [];
    const singular = base.replace(/s$/, '');
    const formas = [base, singular, OTRAS_FORMAS[singular]].filter(Boolean);
    return PRODUCTOS.filter((nombre) => {
      const n = sinTildes(nombre);
      return formas.some((f) => n.startsWith(f) || n.split(' ').some((p) => p.startsWith(f)));
    });
  };

  const elegirProducto = (nombre) => {
    const resto = campo.value.slice(campo.selectionStart).replace(/^\S*\s*/, '');
    const antes = `${campo.value.slice(0, desde)}${nombre} `;
    campo.value = antes + resto;
    campo.setSelectionRange(antes.length, antes.length);
    ocultarSugerencias();
    campo.focus();
  };

  const sugerir = () => {
    // Al pedir el nombre o el teléfono no se sugiere nada.
    if (pendiente || !PRODUCTOS.length) { ocultarSugerencias(); return; }
    const antes = campo.value.slice(0, campo.selectionStart);
    const letras = '[a-záéíóúüñ]+';
    // Primero las dos últimas palabras ("chorizo bo") y, si no coinciden, la última.
    const intentos = [new RegExp(`${letras} ${letras}$`, 'i'), new RegExp(`${letras}$`, 'i')];
    let hallados = [];
    let escrito = '';
    for (const forma of intentos) {
      escrito = forma.exec(antes)?.[0] || '';
      hallados = parecidos(escrito);
      if (hallados.length) break;
    }
    // Si ya está escrito entero y no hay otra opción, no estorba.
    if (!hallados.length || (hallados.length === 1 && sinTildes(hallados[0]) === sinTildes(escrito))) {
      ocultarSugerencias();
      return;
    }
    desde = antes.length - escrito.length;
    marcada = -1;
    sugerencias.replaceChildren(...hallados.slice(0, 6).map((nombre) => {
      const b = el('button', '', nombre);
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', 'false');
      // Sin esto, tocar la opción cierra el teclado del celular.
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', () => elegirProducto(nombre));
      return b;
    }));
    sugerencias.hidden = false;
  };

  /** Flechas, Enter, Tab y Escape sobre la lista. true si la tecla era para la lista. */
  const teclaEnSugerencias = (e) => {
    if (sugerencias.hidden) return false;
    const opciones = [...sugerencias.children];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      marcada = marcada < 0 && paso < 0 ? opciones.length - 1 : (marcada + paso + opciones.length) % opciones.length;
      opciones.forEach((b, i) => b.setAttribute('aria-selected', String(i === marcada)));
    } else if (e.key === 'Tab' || (e.key === 'Enter' && marcada >= 0)) {
      elegirProducto(opciones[Math.max(marcada, 0)].textContent);
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      ocultarSugerencias();
    } else {
      return false;
    }
    e.preventDefault();
    return true;
  };
  campo.addEventListener('input', sugerir);
  campo.addEventListener('click', sugerir);
  campo.addEventListener('blur', ocultarSugerencias);

  let ocupado = false;
  let saludado = false;
  let nombrePendiente = ''; // nombre ya escrito mientras falta el teléfono
  let pendiente = null; // mensaje que espera los datos del cliente para volver a mandarse

  const burbuja = (texto, clase) => {
    const m = el('div', `ltc-m ${clase || ''}`.trim());
    // Los enlaces se arman como nodos: nunca se interpreta HTML.
    String(texto).split(/(https:\/\/[^\s]+)/).forEach((parte, i) => {
      if (i % 2 === 0) { m.append(parte); return; }
      const a = el('a', '', parte);
      a.href = parte;
      a.target = '_blank';
      a.rel = 'noopener';
      a.style.color = 'inherit';
      m.appendChild(a);
    });
    if (clase !== 'ltc-esperando') {
      m.appendChild(el('span', 'ltc-hora', new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })));
    }
    msgs.appendChild(m);
    msgs.scrollTop = msgs.scrollHeight;
    return m;
  };

  const bloquear = (si) => {
    ocupado = si;
    campo.disabled = si;
    enviar.disabled = si;
    panel.querySelectorAll('.ltc-atajos button,.ltc-lista button').forEach((b) => { b.disabled = si; });
  };

  /** Ajusta la caja de escribir según lo que se está preguntando. */
  const prepararCampo = () => {
    const pideDatos = !!pendiente;
    const pideTelefono = pideDatos && !!nombrePendiente;
    campo.placeholder = pideTelefono ? 'Tu teléfono' : pideDatos ? 'Tu nombre' : 'Escribí un mensaje';
    campo.inputMode = pideTelefono ? 'tel' : 'text';
    campo.autocomplete = pideTelefono ? 'tel' : pideDatos ? 'name' : 'off';
    campo.maxLength = pideTelefono ? 25 : pideDatos ? 60 : 500;
  };

  /** Lista de precios por grupo, con buscador y filtro. */
  const mostrarPrecios = ({ items, actualizado }) => {
    const limpiar = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const [, mes, dia] = String(actualizado || '').split('-');
    const m = el('div', 'ltc-m ltc-precios');
    const titulo = el('h4', '', dia ? `Precios por kg · actualizados el ${Number(dia)}/${Number(mes)}` : 'Precios por kg');
    const buscador = el('input');
    buscador.type = 'search';
    buscador.placeholder = 'Buscar un corte';
    buscador.setAttribute('aria-label', 'Buscar un corte');
    const filtros = el('div', 'ltc-filtros');
    const filas = el('div', 'ltc-filas');
    const grupos = [...new Set(items.map((p) => p.grupo))];
    let elegido = 'Todos';

    const dibujar = () => {
      const buscado = limpiar(buscador.value);
      filas.replaceChildren();
      grupos.filter((g) => elegido === 'Todos' || g === elegido).forEach((g) => {
        const delGrupo = items.filter((p) => p.grupo === g && limpiar(p.corte).includes(buscado));
        if (!delGrupo.length) return;
        filas.appendChild(el('div', 'ltc-grupo', g));
        delGrupo.forEach((p) => {
          const fila = el('div', 'ltc-fila');
          fila.append(el('span', '', p.corte), el('b', '', `$${Number(p.precio).toLocaleString('es-AR', { maximumFractionDigits: 0 })}`));
          filas.appendChild(fila);
        });
      });
      if (!filas.childElementCount) filas.appendChild(el('div', 'ltc-vacio', 'No encontré ese corte. Preguntame abajo.'));
    };

    ['Todos', ...grupos].forEach((g) => {
      const b = el('button', '', g);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(g === elegido));
      b.addEventListener('click', () => {
        elegido = g;
        [...filtros.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        dibujar();
        filas.scrollTop = 0;
      });
      filtros.appendChild(b);
    });
    buscador.addEventListener('input', dibujar);
    dibujar();
    m.append(titulo, buscador, filtros, filas);
    msgs.appendChild(m);
    // Se muestra desde el principio de la lista, no desde el final.
    msgs.scrollTop += m.getBoundingClientRect().top - msgs.getBoundingClientRect().top - 8;
  };

  const pideLista = (texto) => /^(4|precios?|ver (los )?precios|lista de precios)$/i.test(String(texto).trim());

  /** Esqueleto con la forma de la lista de precios, mientras llega. */
  const esqueletoPrecios = () => {
    const m = el('div', 'ltc-m ltc-precios');
    m.setAttribute('role', 'status');
    const titulo = el('p', 'ltc-cargando');
    const giro = el('span', 'ltc-giro');
    giro.setAttribute('aria-hidden', 'true');
    titulo.append(giro, 'Cargando precios…');
    const hueso = (clase, ancho) => {
      const i = el('i', `ltc-hueso ${clase || ''}`.trim());
      i.style.display = 'block';
      if (ancho) i.style.width = ancho;
      i.setAttribute('aria-hidden', 'true');
      return i;
    };
    const filtros = el('div', 'ltc-hueso-filtros');
    filtros.append(hueso(), hueso(), hueso(), hueso());
    m.append(titulo, hueso('ltc-hueso-buscar'), filtros);
    ['38%', '55%', '30%', '48%', '42%', '33%'].forEach((ancho) => {
      const fila = el('div', 'ltc-hueso-fila');
      fila.append(hueso('', ancho), hueso('', '18%'));
      m.appendChild(fila);
    });
    msgs.appendChild(m);
    msgs.scrollTop = msgs.scrollHeight;
    return m;
  };

  const indicador = (texto) => (pideLista(texto) ? esqueletoPrecios() : burbuja('escribiendo…', 'ltc-esperando'));

  // Preguntas del bot que se contestan tocando un botón: número que entiende el bot y rótulo.
  const BOTONES = {
    completar: [['1', 'Sí, está completo'], ['2', 'Quiero agregar algo']],
    resolver: [['1', 'Está completo'], ['2', 'Descartarlo']],
  };

  /** Botones para contestar sin escribir. */
  const botonesRespuesta = (opciones) => {
    const ultima = msgs.lastElementChild;
    if (!ultima) return;
    const lista = el('div', 'ltc-lista');
    opciones.forEach(([numero, rotulo]) => {
      const b = el('button', '', rotulo);
      b.type = 'button';
      b.addEventListener('click', () => {
        if (ocupado) return;
        lista.remove();
        burbuja(rotulo, 'ltc-yo');
        mandar(numero, false);
      });
      lista.appendChild(b);
    });
    ultima.appendChild(lista);
    msgs.scrollTop = msgs.scrollHeight;
  };

  const mandar = async (texto, mostrar = true, callado = false, esperaPrevia = null) => {
    const limpio = String(texto || '').trim();
    if (!limpio || ocupado) return;
    if (mostrar) burbuja(limpio, 'ltc-yo');
    const espera = esperaPrevia || indicador(limpio);
    bloquear(true);
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), ESPERA_MAX_MS);
    try {
      const r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sesion, texto: limpio, ...contacto }),
        signal: control.signal,
      });
      const datos = await r.json().catch(() => ({}));
      if (!callado) espera.remove();
      if (datos.necesitaDatos) {
        pendiente = limpio;
        burbuja(nombrePendiente
          ? '¿A qué teléfono (WhatsApp) te contactamos?'
          : 'Perfecto. Para anotarlo, decime tu nombre o el de tu negocio.');
        prepararCampo();
        return;
      }
      const respuestas = Array.isArray(datos.respuestas) && datos.respuestas.length
        ? datos.respuestas
        : ['No pude responder ahora. Probá de nuevo en un momento.'];
      if (!callado) {
        if (Array.isArray(datos.lista?.items) && datos.lista.items.length) mostrarPrecios(datos.lista);
        else respuestas.forEach((t) => burbuja(String(t)));
        if (BOTONES[datos.estado]) botonesRespuesta(BOTONES[datos.estado]);
      }
    } catch {
      espera.remove();
      burbuja('No me pude conectar. Revisá tu internet y probá de nuevo.');
    } finally {
      clearTimeout(reloj);
      bloquear(false);
      campo.value = '';
      campo.focus();
    }
  };

  /** Manda una opción de la lista: primero vuelve al menú, por si quedó algo a medias. */
  const mandarOpcion = async (numero) => {
    const espera = indicador(numero);
    await mandar('menú', false, true, espera);
    await mandar(numero, false, false, espera);
  };

  /** Los datos se piden recién cuando hacen falta, dentro de la conversación. */
  const pedirDatos = (texto) => {
    const limpio = String(texto || '').trim();
    if (!limpio) return;
    burbuja(limpio, 'ltc-yo');
    campo.value = '';
    if (!nombrePendiente) {
      if (limpio.length < 2) {
        burbuja('Escribime tu nombre o el de tu negocio.');
      } else {
        nombrePendiente = limpio.slice(0, 60);
        burbuja(`Gracias, ${nombrePendiente}. ¿A qué teléfono (WhatsApp) te contactamos?`);
      }
    } else {
      const nuevo = { nombre: nombrePendiente, telefono: limpio };
      if (!contactoValido(nuevo)) {
        burbuja('Ese teléfono no me sirve. Escribilo con característica, por ejemplo 11 1234 5678.');
      } else {
        contacto = nuevo;
        try { localStorage.setItem(CLAVE_CONTACTO, JSON.stringify(contacto)); } catch { /* sin almacenamiento */ }
        const quiso = pendiente;
        pendiente = null;
        prepararCampo();
        mandar(quiso, false);
        return;
      }
    }
    prepararCampo();
    campo.focus();
  };

  const elegir = (numero, rotulo) => {
    if (ocupado) return;
    burbuja(rotulo, 'ltc-yo');
    // Elegir otra cosa deja sin efecto lo que estaba esperando datos.
    pendiente = null;
    prepararCampo();
    mandarOpcion(numero);
  };

  /** "Consultar precio" de un producto: abre el chat ya preguntando por ese corte. */
  const consultarPrecio = async (producto) => {
    if (ocupado) return;
    burbuja(`Precio de ${producto}`, 'ltc-yo');
    pendiente = null;
    prepararCampo();
    const espera = indicador(producto);
    await mandar('menú', false, true, espera);
    await mandar(`precio de ${producto}`, false, false, espera);
  };

  /** El número de la persona, a un toque de WhatsApp, y la alternativa de seguir en el chat. */
  const mostrarPersona = () => {
    // Lo que estaba esperando nombre o teléfono queda sin efecto: para hablar no hace falta.
    pendiente = null;
    prepararCampo();
    msgs.querySelector('.ltc-persona')?.remove();
    const m = burbuja(`Para hablar con una persona, escribinos por WhatsApp al ${PERSONA}.
O si preferís, hacé tu pedido acá mismo con nuestro asistente.`, 'ltc-persona');
    const lista = el('div', 'ltc-lista');
    const wsp = el('a', 'ltc-wsp', 'Abrir WhatsApp');
    wsp.href = WHATSAPP;
    wsp.target = '_blank';
    wsp.rel = 'noopener';
    const pedido = el('button', '', 'Hacer el pedido acá');
    pedido.type = 'button';
    pedido.addEventListener('click', () => elegir(...OPCIONES[0]));
    lista.append(wsp, pedido);
    m.appendChild(lista);
    msgs.scrollTop = msgs.scrollHeight;
  };

  /** Los pedidos para la casa van a Rosita: se explica y queda el botón para ir. */
  const mostrarMinorista = () => {
    pendiente = null;
    prepararCampo();
    msgs.querySelector('.ltc-minorista')?.remove();
    const m = burbuja(`¡Genial! Los pedidos para tu casa los atendemos en Rosita, nuestra carnicería.
Entrá, elegí lo que necesites y hacé tu pedido ahí.`, 'ltc-minorista');
    const lista = el('div', 'ltc-lista');
    const ir = el('a', 'ltc-rosita', 'Ir a Rosita');
    ir.href = ROSITA;
    lista.appendChild(ir);
    m.appendChild(lista);
    msgs.scrollTop = msgs.scrollHeight;
  };

  const escribir = () => {
    ocultarSugerencias();
    if (PIDE_PERSONA.test(sinTildes(campo.value).trim())) {
      burbuja(campo.value.trim(), 'ltc-yo');
      campo.value = '';
      return mostrarPersona();
    }
    // Preguntar un precio mientras se piden los datos no es dar el nombre: se contesta la pregunta.
    if (pendiente && /\b(precios?|cuanto)\b/.test(sinTildes(campo.value))) {
      pendiente = null;
      prepararCampo();
    }
    return pendiente ? pedirDatos(campo.value) : mandar(campo.value);
  };

  /** Mensaje con la lista de opciones para tocar. */
  const mostrarOpciones = (texto) => {
    const m = burbuja(texto);
    const lista = el('div', 'ltc-lista');
    OPCIONES.forEach(([numero, rotulo]) => {
      const b = el('button', '', rotulo);
      b.type = 'button';
      b.addEventListener('click', () => {
        const propia = { 7: mostrarPersona, minorista: mostrarMinorista }[numero];
        if (!propia) return elegir(numero, rotulo);
        burbuja(rotulo, 'ltc-yo');
        propia();
      });
      lista.appendChild(b);
    });
    m.appendChild(lista);
    msgs.scrollTop = msgs.scrollHeight;
  };

  const verOpciones = el('button', '', 'Ver opciones');
  verOpciones.type = 'button';
  verOpciones.addEventListener('click', () => mostrarOpciones('Elegí una opción:'));
  atajos.appendChild(verOpciones);

  const saludar = () => {
    saludado = true;
    prepararCampo();
    mostrarOpciones('¡Hola! ¿En qué te puedo ayudar?\nSi lo que buscás no está en la lista, preguntame.');
  };

  const abrir = (porContacto) => {
    panel.classList.add('ltc-abierto');
    boton.style.display = 'none';
    // Quien entra por "Contacto" ve directo el número, sin el menú delante.
    if (porContacto === true) { saludado = true; mostrarPersona(); }
    else if (!saludado) saludar();
    campo.focus();
  };
  const cerrarPanel = () => {
    panel.classList.remove('ltc-abierto');
    boton.style.display = '';
    boton.focus();
  };

  boton.addEventListener('click', abrir);
  // Los enlaces de la página marcados con data-abrir-chat abren el chat en vez de cambiar de página.
  document.addEventListener('click', (e) => {
    const enlace = e.target.closest?.('[data-abrir-chat]');
    if (!enlace || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    abrir(enlace.hasAttribute('data-contacto'));
    if (enlace.dataset.producto) consultarPrecio(enlace.dataset.producto);
  });
  cerrar.addEventListener('click', cerrarPanel);
  // Escape primero achica el chat ampliado y recién después lo cierra.
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (panel.classList.contains('ltc-grande') && agrandar.offsetParent) ponerGrande(false);
    else cerrarPanel();
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); escribir(); });
  // En la compu, Enter envía y Shift+Enter baja de renglón; en el celular Enter baja de renglón,
  // salvo al escribir el nombre o el teléfono.
  campo.addEventListener('keydown', (e) => {
    if (!e.isComposing && teclaEnSugerencias(e)) return;
    if (e.key !== 'Enter' || e.isComposing) return;
    if (!pendiente && (e.shiftKey || matchMedia('(pointer: coarse)').matches)) return;
    e.preventDefault();
    escribir();
  });
  reiniciar.addEventListener('click', () => {
    if (ocupado) return;
    // Empezar de cero también borra los datos: sirve si el equipo es compartido.
    try { localStorage.removeItem(CLAVE); localStorage.removeItem(CLAVE_CONTACTO); } catch { /* sin almacenamiento */ }
    sesion = leerSesion();
    contacto = null;
    nombrePendiente = '';
    pendiente = null;
    msgs.replaceChildren();
    ocultarSugerencias();
    campo.value = '';
    saludar();
    campo.focus();
  });

  // El bot de WhatsApp manda acá con ?chat=1: el chat se abre solo, sin buscar el botón.
  if (new URLSearchParams(location.search).get('chat') === '1') abrir();
})();
