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
  const ATAJOS = [
    ['Menú', 'menú'], ['Pedido', '1'], ['Horarios', '2'], ['Precios', '3'], ['Promos', '4'], ['Estado', '5'], ['Persona', '6'],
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
    .ltc-boton{position:fixed;right:16px;bottom:16px;z-index:9999;background:#7a1f26;color:#fff;border:0;border-radius:999px;padding:12px 20px;font:600 15px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25)}
    .ltc-boton:hover{background:#5c161c}
    .ltc-panel{position:fixed;right:16px;bottom:16px;z-index:10000;width:min(380px,calc(100vw - 24px));height:min(580px,calc(100vh - 32px));background:#fff;border:1px solid #e4ded8;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.28);display:none;flex-direction:column;overflow:hidden;font:15px/1.45 system-ui,sans-serif;color:#231f20}
    .ltc-panel.ltc-abierto{display:flex}
    .ltc-cab{background:#7a1f26;color:#fff;padding:12px 14px;display:flex;align-items:center;gap:8px}
    .ltc-cab strong{flex:1;font-size:15px}
    .ltc-tag{background:#fff;color:#7a1f26;border-radius:999px;font-size:11px;font-weight:700;padding:2px 8px;letter-spacing:.04em}
    .ltc-icono{background:transparent;border:0;color:#fff;cursor:pointer;font-size:13px;padding:4px 6px;border-radius:6px}
    .ltc-icono:hover{background:rgba(255,255,255,.18)}
    .ltc-msgs{flex:1;overflow-y:auto;padding:14px;background:#f7f4f0;display:flex;flex-direction:column;gap:8px}
    .ltc-m{max-width:86%;padding:9px 12px;border-radius:12px;white-space:pre-wrap;word-break:break-word;border:1px solid #e4ded8;background:#fff}
    .ltc-m.ltc-yo{align-self:flex-end;background:#7a1f26;color:#fff;border-color:#7a1f26}
    .ltc-m.ltc-esperando{color:#6b6561;font-style:italic}
    .ltc-atajos{display:flex;gap:6px;flex-wrap:wrap;padding:8px 12px;border-top:1px solid #e4ded8;background:#fff}
    .ltc-atajos button{border:1px solid #7a1f26;background:#fff;color:#7a1f26;border-radius:999px;padding:4px 11px;font:600 13px/1.3 system-ui,sans-serif;cursor:pointer}
    .ltc-atajos button:hover{background:#7a1f26;color:#fff}
    .ltc-form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #e4ded8;background:#fff}
    .ltc-form textarea{flex:1;min-width:0;resize:none;max-height:120px;border:1px solid #cfc7bf;border-radius:10px;padding:9px 11px;font:16px/1.35 system-ui,sans-serif}
    .ltc-form button{border:0;background:#7a1f26;color:#fff;border-radius:10px;padding:9px 15px;font:600 15px system-ui,sans-serif;cursor:pointer}
    .ltc-form button:disabled,.ltc-form textarea:disabled{opacity:.55;cursor:not-allowed}
    .ltc-nota{font-size:12px;color:#6b6561;padding:0 12px 10px;background:#fff}
    .ltc-datos{flex:1;overflow-y:auto;padding:16px;background:#f7f4f0;display:flex;flex-direction:column;gap:10px}
    .ltc-datos label{display:flex;flex-direction:column;gap:4px;font-weight:600;font-size:14px}
    .ltc-datos input{border:1px solid #cfc7bf;border-radius:10px;padding:10px 11px;font:16px system-ui,sans-serif}
    .ltc-datos button{border:0;background:#7a1f26;color:#fff;border-radius:10px;padding:11px;font:600 15px system-ui,sans-serif;cursor:pointer}
    .ltc-datos p{margin:0}
    .ltc-error{color:#a3121c;font-size:13px;min-height:18px}
    .ltc-panel [hidden]{display:none}
    .ltc-nota a{color:#7a1f26;font-weight:600}
    .ltc-panel :focus-visible,.ltc-boton:focus-visible{outline:3px solid #e0a3a8;outline-offset:2px}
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

  const boton = el('button', 'ltc-boton', 'Hacé tu pedido');
  boton.type = 'button';
  boton.setAttribute('aria-haspopup', 'dialog');

  const panel = el('div', 'ltc-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat de pedidos');

  const cab = el('div', 'ltc-cab');
  const titulo = el('strong', '', 'Asistente La Trinidad');
  const tag = el('span', 'ltc-tag', 'NUEVO');
  const reiniciar = el('button', 'ltc-icono', 'Reiniciar');
  reiniciar.type = 'button';
  reiniciar.title = 'Empezar una conversación nueva';
  const cerrar = el('button', 'ltc-icono', 'Cerrar');
  cerrar.type = 'button';
  cab.append(titulo, tag, reiniciar, cerrar);

  const msgs = el('div', 'ltc-msgs');
  msgs.setAttribute('role', 'log');
  msgs.setAttribute('aria-live', 'polite');

  const atajos = el('div', 'ltc-atajos');
  const form = el('form', 'ltc-form');
  // Varios renglones: los pedidos suelen escribirse un corte debajo del otro.
  const campo = el('textarea');
  campo.rows = 2;
  campo.maxLength = 500;
  campo.placeholder = 'Escribí tu mensaje';
  campo.setAttribute('aria-label', 'Tu mensaje');
  campo.autocomplete = 'off';
  const enviar = el('button', '', 'Enviar');
  enviar.type = 'submit';
  form.append(campo, enviar);

  // Primero los datos: sin nombre y teléfono no se puede tomar un pedido.
  const datosForm = el('form', 'ltc-datos');
  datosForm.noValidate = true;
  const campoDe = (rotulo, tipo, autocompletar, largo) => {
    const etiqueta = el('label', '', rotulo);
    const input = el('input');
    input.type = tipo;
    input.autocomplete = autocompletar;
    input.maxLength = largo;
    etiqueta.appendChild(input);
    return [etiqueta, input];
  };
  const [filaNombre, campoNombre] = campoDe('Tu nombre o el de tu negocio', 'text', 'name', 60);
  const [filaTelefono, campoTelefono] = campoDe('Teléfono (WhatsApp)', 'tel', 'tel', 25);
  const error = el('p', 'ltc-error');
  error.setAttribute('role', 'alert');
  const empezar = el('button', '', 'Empezar');
  empezar.type = 'submit';
  datosForm.append(el('p', '', 'Para tomar tu pedido necesitamos saber quién sos.'), filaNombre, filaTelefono, error, empezar);

  const nota = el('div', 'ltc-nota', 'Usamos tus datos solo para tu pedido. ¿Preferís una persona? ');
  const enlace = el('a', '', 'WhatsApp');
  enlace.href = WHATSAPP;
  enlace.target = '_blank';
  enlace.rel = 'noopener';
  nota.appendChild(enlace);
  panel.append(cab, datosForm, msgs, atajos, form, nota);
  document.body.append(boton, panel);

  let ocupado = false;
  let saludado = false;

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
    msgs.appendChild(m);
    msgs.scrollTop = msgs.scrollHeight;
    return m;
  };

  const bloquear = (si) => {
    ocupado = si;
    campo.disabled = si;
    enviar.disabled = si;
    atajos.querySelectorAll('button').forEach((b) => { b.disabled = si; });
  };

  const mandar = async (texto) => {
    const limpio = String(texto || '').trim();
    if (!limpio || ocupado || !contacto) return;
    burbuja(limpio, 'ltc-yo');
    const espera = burbuja('Escribiendo…', 'ltc-esperando');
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
      respuestas.forEach((t) => burbuja(String(t)));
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

  ATAJOS.forEach(([rotulo, texto]) => {
    const b = el('button', '', rotulo);
    b.type = 'button';
    b.addEventListener('click', () => mandar(texto));
    atajos.appendChild(b);
  });

  /** Muestra el formulario de datos o la conversación. */
  const mostrarPaso = () => {
    datosForm.hidden = !!contacto;
    [msgs, atajos, form].forEach((n) => { n.hidden = !contacto; });
  };

  const abrir = () => {
    panel.classList.add('ltc-abierto');
    boton.style.display = 'none';
    mostrarPaso();
    if (!contacto) {
      campoNombre.focus();
    } else if (!saludado) {
      saludado = true;
      mandar('hola');
    } else {
      campo.focus();
    }
  };
  const cerrarPanel = () => {
    panel.classList.remove('ltc-abierto');
    boton.style.display = '';
    boton.focus();
  };

  boton.addEventListener('click', abrir);
  cerrar.addEventListener('click', cerrarPanel);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarPanel(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); mandar(campo.value); });
  // En la compu, Enter envía y Shift+Enter baja de renglón; en el celular Enter baja de renglón.
  campo.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || matchMedia('(pointer: coarse)').matches) return;
    e.preventDefault();
    mandar(campo.value);
  });
  datosForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const nuevo = { nombre: campoNombre.value.trim(), telefono: campoTelefono.value.trim() };
    if (!contactoValido(nuevo)) {
      error.textContent = 'Escribí tu nombre y un teléfono con característica, por ejemplo 11 1234 5678.';
      return;
    }
    error.textContent = '';
    contacto = nuevo;
    try { localStorage.setItem(CLAVE_CONTACTO, JSON.stringify(contacto)); } catch { /* sin almacenamiento */ }
    mostrarPaso();
    saludado = true;
    mandar('hola');
  });
  reiniciar.addEventListener('click', () => {
    if (ocupado) return;
    // Empezar de cero también borra los datos: sirve si el equipo es compartido.
    try { localStorage.removeItem(CLAVE); localStorage.removeItem(CLAVE_CONTACTO); } catch { /* sin almacenamiento */ }
    sesion = leerSesion();
    contacto = null;
    saludado = false;
    msgs.replaceChildren();
    datosForm.reset();
    mostrarPaso();
    campoNombre.focus();
  });
})();
