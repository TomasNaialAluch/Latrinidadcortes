// Chat de pedidos de Frigorífico La Trinidad.
// Pide nombre y teléfono y habla con /api/chat, que Firebase Hosting manda a la función chatWeb.
// Los pedidos confirmados y lo que tenga que atender una persona llegan a la página Hoy de Mi Reparto.
(() => {
  'use strict';

  const ENDPOINT = '/api/chat';
  const CLAVE = 'lt_chat_sesion';
  const CLAVE_CONTACTO = 'lt_chat_contacto';
  const WHATSAPP = 'https://wa.me/5491173508899';
  const ESPERA_MAX_MS = 25000;
  // Número que entiende el bot y cómo se muestra en la lista.
  const OPCIONES = [
    ['1', 'Hacer un pedido'], ['2', 'Horarios y ubicación'], ['3', 'Precios'], ['4', 'Promociones'], ['6', 'Hablar con una persona'],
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
    .ltc-lista button:disabled{opacity:.55;cursor:not-allowed}
    .ltc-atajos{display:flex;gap:6px;overflow-x:auto;padding:6px 10px;flex:none}
    .ltc-atajos button{flex:none;border:0;border-radius:999px;background:#fff;color:#202325;box-shadow:0 1px 2px rgba(0,0,0,.16);padding:7px 13px;font:600 13px/1.3 Archivo,system-ui,sans-serif;cursor:pointer}
    .ltc-atajos button:hover{background:#d3e2e7}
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
  cab.append(avatar, quien, reiniciar, cerrar);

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
  panel.append(cab, msgs, atajos, form, nota);
  document.body.append(boton, panel);

  let ocupado = false;
  let saludado = false;
  let nombrePendiente = ''; // nombre ya escrito mientras falta el teléfono
  let pendiente = null; // lo que el cliente quiso hacer antes de dar sus datos
  let esperandoPedido = false; // eligió "Hacer un pedido" y todavía no lo escribió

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
    const pideDatos = !contacto && !!pendiente && !esperandoPedido;
    const pideTelefono = pideDatos && !!nombrePendiente;
    campo.placeholder = pideTelefono ? 'Tu teléfono' : pideDatos ? 'Tu nombre' : esperandoPedido ? 'Tu pedido' : 'Escribí un mensaje';
    campo.inputMode = pideTelefono ? 'tel' : 'text';
    campo.autocomplete = pideTelefono ? 'tel' : pideDatos ? 'name' : 'off';
    campo.maxLength = pideTelefono ? 25 : pideDatos ? 60 : 500;
  };

  const mandar = async (texto, mostrar = true, callado = false) => {
    const limpio = String(texto || '').trim();
    if (!limpio || ocupado || !contacto) return;
    if (mostrar) burbuja(limpio, 'ltc-yo');
    const espera = burbuja('escribiendo…', 'ltc-esperando');
    bloquear(true);
    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), ESPERA_MAX_MS);
    try {
      const r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sesion, texto: limpio, nombre: contacto.nombre, telefono: contacto.telefono }),
        signal: control.signal,
      });
      const datos = await r.json().catch(() => ({}));
      espera.remove();
      const respuestas = Array.isArray(datos.respuestas) && datos.respuestas.length
        ? datos.respuestas
        : ['No pude responder ahora. Probá de nuevo en un momento.'];
      if (!callado) respuestas.forEach((t) => burbuja(String(t)));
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
    await mandar('menú', false, true);
    await mandar(numero, false);
  };

  /** El pedido ya está escrito: entra al paso de pedido sin repetir la pregunta y lo manda. */
  const mandarPedido = async (texto) => {
    await mandar('menú', false, true);
    await mandar('1', false, true);
    await mandar(texto, false);
  };

  /** Antes del primer mensaje al bot, el nombre y el teléfono se preguntan en la conversación. */
  const pedirDatos = (texto) => {
    const limpio = String(texto || '').trim();
    if (!limpio) return;
    burbuja(limpio, 'ltc-yo');
    campo.value = '';
    if (!pendiente) {
      pendiente = { texto: limpio };
      burbuja('Dale. Decime tu nombre o el de tu negocio.');
    } else if (esperandoPedido) {
      esperandoPedido = false;
      pendiente.pedido = limpio;
      burbuja(nombrePendiente
        ? '¿A qué teléfono (WhatsApp) te contactamos?'
        : 'Perfecto. Ahora decime tu nombre o el de tu negocio.');
    } else if (!nombrePendiente) {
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
        if (quiso.pedido) mandarPedido(quiso.pedido);
        else if (quiso.opcion) mandarOpcion(quiso.opcion);
        else mandar(quiso.texto, false);
        return;
      }
    }
    prepararCampo();
    campo.focus();
  };

  const elegir = (numero, rotulo) => {
    if (ocupado) return;
    burbuja(rotulo, 'ltc-yo');
    if (contacto) {
      mandarOpcion(numero);
      return;
    }
    pendiente = { opcion: numero };
    esperandoPedido = numero === '1';
    if (esperandoPedido) burbuja('Escribime los cortes y la cantidad, por ejemplo: 8 carré, 6 pechitos, 30 kg churrasquito.');
    else if (nombrePendiente) burbuja('¿A qué teléfono (WhatsApp) te contactamos?');
    else burbuja('Dale. Antes, decime tu nombre o el de tu negocio.');
    prepararCampo();
    campo.focus();
  };

  const escribir = () => (contacto ? mandar(campo.value) : pedirDatos(campo.value));

  /** Mensaje con la lista de opciones para tocar. */
  const mostrarOpciones = (texto) => {
    const m = burbuja(texto);
    const lista = el('div', 'ltc-lista');
    OPCIONES.forEach(([numero, rotulo]) => {
      const b = el('button', '', rotulo);
      b.type = 'button';
      b.addEventListener('click', () => elegir(numero, rotulo));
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

  const abrir = () => {
    panel.classList.add('ltc-abierto');
    boton.style.display = 'none';
    if (!saludado) saludar();
    campo.focus();
  };
  const cerrarPanel = () => {
    panel.classList.remove('ltc-abierto');
    boton.style.display = '';
    boton.focus();
  };

  boton.addEventListener('click', abrir);
  cerrar.addEventListener('click', cerrarPanel);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarPanel(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); escribir(); });
  // En la compu, Enter envía y Shift+Enter baja de renglón; en el celular Enter baja de renglón,
  // salvo al escribir el nombre o el teléfono.
  campo.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    if ((contacto || esperandoPedido) && (e.shiftKey || matchMedia('(pointer: coarse)').matches)) return;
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
    esperandoPedido = false;
    msgs.replaceChildren();
    campo.value = '';
    saludar();
    campo.focus();
  });
})();
