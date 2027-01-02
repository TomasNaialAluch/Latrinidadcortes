// La cuenta del cliente: ingreso, registro, inicio con botones grandes, y una pantalla para cada cosa.
// Las listas se piden de a páginas, y solo cuando se abre su pantalla. Los textos de los datos van siempre con
// textContent (nunca como HTML), para que nada de lo que venga de afuera pueda meter código en la página.
import { abrirMapaGoogle, type MapaCamioneta, type Punto } from './mapa';
import { enlaceNoSirve, sinSenal, textoDeError, type Api, type Comprobante, type Cuenta, type Filtros, type Mensaje, type Pagina, type Pedido } from './api';

/** La app instalada de los clientes (apps/): es esta misma pantalla, sin el resto de la página. */
const EN_APP = import.meta.env.PUBLIC_APP === 'clientes';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const pesos = (n: number) => `$ ${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fechaCorta = (f: string) => { const [y, m, d] = f.split('-'); return d ? `${d}/${m}/${y}` : f; };
/** "Martes 29 de diciembre" (con el año solo si no es este). */
const fecha = (f: string) => {
  const d = new Date(`${f}T12:00:00`);
  if (Number.isNaN(d.getTime())) return f;
  const otroAnio = d.getFullYear() !== new Date().getFullYear();
  const t = d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', ...(otroAnio ? { year: 'numeric' } : {}) }).replace(',', '');
  return t[0].toUpperCase() + t.slice(1);
};
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const ESTADO_PEDIDO = { pendiente: 'En preparación', armado: 'Listo para salir', entregado: 'Entregado', 'no-entregado': 'No se pudo entregar' } as const;

const DE_CUENTA = ['saldo', 'saldoAnterior'];
const ROTULOS: Record<string, string> = { descuento: 'Descuento', saldo: 'Saldo a favor', saldoAnterior: 'Saldo anterior', aumento: 'Aumento', redondeo: 'Redondeo' };
const rotulo = (a: { tipo: string; motivo: string }) => {
  const base = ROTULOS[a.tipo] || 'Ajuste';
  return a.motivo && a.motivo.toLowerCase() !== base.toLowerCase() ? `${base}: ${a.motivo}` : base;
};
const FUENTES = "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Oswald:wght@500;600&family=Playfair+Display:wght@700;800&display=swap');";

// El marco está aislado y no comparte origen con la página: el logo se le pasa ya cargado.
let logo = '';
const logoComprobante = async () => {
  if (logo) return logo;
  const archivo = await (await fetch('/logo-comprobante.png')).blob();
  logo = await new Promise<string>((ok, mal) => { const l = new FileReader(); l.onload = () => ok(String(l.result)); l.onerror = mal; l.readAsDataURL(archivo); });
  return logo;
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, clase?: string, texto?: string) => {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
};

/**
 * Cambia un marco por otro nuevo con ese contenido. No se reusa el mismo: cambiarle la dirección suma un paso al
 * historial del navegador, y el botón "atrás" del celular movería el marco en vez de la pantalla.
 */
const renovarMarco = (id: string, contenido: { src?: string; srcdoc?: string } = {}) => {
  const viejo = $<HTMLIFrameElement>(id);
  const nuevo = viejo.cloneNode(false) as HTMLIFrameElement;
  nuevo.removeAttribute('src'); nuevo.removeAttribute('srcdoc');
  if (contenido.src) nuevo.src = contenido.src;
  if (contenido.srcdoc) nuevo.srcdoc = contenido.srcdoc;
  viejo.replaceWith(nuevo);
};

export const iniciarCuenta = async () => {
  const raiz = $('cuenta');
  let actual = 'cargando';
  /** Muestra una sola pantalla. `inicio` es el menú; las que cuelgan de él se cierran con "Volver" o el botón atrás del celular. */
  const vista = (v: string) => {
    actual = v;
    raiz.querySelectorAll<HTMLElement>('[data-vista]').forEach((e) => { e.hidden = e.dataset.vista !== v; });
    window.scrollTo(0, 0);
    // Quien usa lector de pantalla se entera del cambio: el foco va al título de la pantalla nueva.
    const titulo = raiz.querySelector<HTMLElement>(`[data-vista="${v}"] h1`);
    if (titulo && v !== 'ingreso') { titulo.tabIndex = -1; titulo.focus({ preventScroll: true }); }
  };
  const abrir = (v: string) => {
    aviso('cuenta-error'); aviso('cuenta-ok');
    if (actual === 'inicio' || actual === 'ingreso') history.pushState({ cuenta: v }, '');
    vista(v);
    if (v === 'pedidos' && !pedidos.cargado) void pedidos.cargar(true);
    if (v === 'comprobantes' && !comprobantes.cargado) void comprobantes.cargar(true);
  };
  const SECCIONES = ['chat', 'pedidos', 'comprobantes'];
  const DE_INGRESO = ['entrar', 'crear', 'olvide', 'olvide-listo']; // cuelgan de la pantalla de ingreso
  const atras = () => {
    if (SECCIONES.includes(actual)) alInicio();
    else if (DE_INGRESO.includes(actual)) {
      if (sesionActual) return void alSesion();
      aviso('cuenta-error'); aviso('cuenta-ok'); vista('ingreso');
    }
  };
  window.addEventListener('popstate', atras);
  // Si se llegó desde el enlace de un mail no hay paso anterior en la página: se vuelve sin tocar el historial.
  raiz.querySelectorAll('[data-inicio]').forEach((b) => b.addEventListener('click', () => (history.state?.cuenta ? history.back() : atras())));
  const aviso = (id: 'cuenta-error' | 'cuenta-ok', texto = '') => {
    const e = $(id); e.textContent = texto; e.hidden = !texto;
    if (texto) e.scrollIntoView({ block: 'nearest' }); // con el teclado abierto podría quedar arriba, fuera de la vista
  };
  const falla = (e: unknown) => aviso('cuenta-error', textoDeError(e));

  // Con ?demo (solo en desarrollo) se usa un servidor de mentira para probar y sacar capturas.
  const api: Api = import.meta.env.DEV && new URLSearchParams(location.search).has('demo')
    ? (await import('./demo')).crearApiDemo(new URLSearchParams(location.search).get('demo') || 'vinculada')
    : (await import('./api')).crearApi();

  let cuenta: Cuenta | null = null;
  let mailActual = '';
  let alSalir = ''; // mensaje para mostrar cuando se cierra la sesión sola
  let alEntrar = ''; // mensaje para mostrar apenas entra

  // ── Ingreso ──
  /** Marca un campo con su error al lado, y lleva ahí el cursor. Sin texto, lo borra. */
  const malCampo = (campo: HTMLInputElement, texto = '') => {
    const id = `mal-${campo.form?.id || ''}-${campo.name}`;
    document.getElementById(id)?.remove();
    const ayuda = (campo.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && x !== id);
    campo.removeAttribute('aria-invalid');
    if (texto) {
      const p = el('p', 'cuenta__mal', texto); p.id = id;
      campo.closest('label')!.after(p);
      campo.setAttribute('aria-invalid', 'true');
      ayuda.unshift(id);
      campo.focus();
    }
    if (ayuda.length) campo.setAttribute('aria-describedby', ayuda.join(' ')); else campo.removeAttribute('aria-describedby');
    return false;
  };
  const campoEn = (form: string, nombre: string) => $<HTMLFormElement>(form).querySelector(`[name=${nombre}]`) as HTMLInputElement;
  const mailDe = (form: string) => campoEn(form, 'mail').value.trim();
  const MAL_ESCRITO = /@(gmail\.(con|co|cm|om)|gmai\.com|gmial\.com|gmal\.com|hotmail\.(con|co)|hotmial\.com|hotmal\.com|outlook\.con|yahoo\.con)$/i;
  const mailSirve = (form: string) => {
    const mail = mailDe(form);
    if (!mail) return malCampo(campoEn(form, 'mail'), 'Escribí tu mail.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return malCampo(campoEn(form, 'mail'), 'Ese mail no está completo. Por ejemplo: ana@gmail.com');
    if (MAL_ESCRITO.test(mail)) return malCampo(campoEn(form, 'mail'), 'Revisá cómo termina tu mail. Por ejemplo: @gmail.com o @hotmail.com');
    return true;
  };
  const claveNuevaSirve = (form: string) => campoEn(form, 'clave').value.length >= 8
    || malCampo(campoEn(form, 'clave'), 'La clave tiene que tener 8 letras o números, o más.');
  /** Un formulario: valida, muestra que está trabajando y no deja mandar dos veces. */
  const formulario = (id: string, accion: () => Promise<unknown>, sirve: () => boolean) => {
    const form = $<HTMLFormElement>(id);
    const b = form.querySelector('[type=submit]') as HTMLButtonElement;
    form.querySelectorAll('input').forEach((c) => c.addEventListener('input', () => { if (c.getAttribute('aria-invalid')) malCampo(c); }));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault(); aviso('cuenta-error'); aviso('cuenta-ok');
      form.querySelectorAll<HTMLInputElement>('input[name]').forEach((c) => malCampo(c));
      if (b.disabled || !sirve()) return;
      const texto = b.textContent;
      b.disabled = true; b.textContent = 'Un momento…';
      // La clave a la vista se tapa al mandar: así el celular ofrece guardarla.
      const clave = form.querySelector<HTMLInputElement>('[name=clave]');
      if (clave) clave.type = 'password';
      try { await accion(); } catch (e) { falla(e); } finally {
        b.disabled = false; b.textContent = texto;
        if (clave) clave.type = form.querySelector<HTMLInputElement>('[data-ver-clave]')?.checked ? 'text' : 'password';
      }
    });
  };
  const vaciarClaves = () => ['form-entrar', 'form-crear', 'form-nueva'].forEach((f) => { campoEn(f, 'clave').value = ''; });
  raiz.querySelectorAll<HTMLInputElement>('[data-ver-clave]').forEach((c) => c.addEventListener('change', () => {
    (c.form!.querySelector('[name=clave]') as HTMLInputElement).type = c.checked ? 'text' : 'password';
  }));
  raiz.querySelectorAll('[data-google]').forEach((b) => b.addEventListener('click', async () => { aviso('cuenta-error'); try { await api.entrarConGoogle(); } catch (e) { falla(e); } }));
  $('ir-entrar').addEventListener('click', () => abrir('entrar'));
  $('ir-crear').addEventListener('click', () => abrir('crear'));
  $('ir-olvide').addEventListener('click', () => {
    const mail = mailDe('form-entrar');
    if (mail && !mail.includes('@')) return aviso('cuenta-error', 'Si trabajás en La Trinidad, pedile a un gerente que te cambie la clave.');
    campoEn('form-olvide', 'mail').value = mail;
    abrir('olvide');
  });
  formulario('form-entrar', () => api.entrarConMail(mailDe('form-entrar'), campoEn('form-entrar', 'clave').value), () => {
    if (!mailDe('form-entrar')) return malCampo(campoEn('form-entrar', 'mail'), 'Escribí tu mail.');
    return !!campoEn('form-entrar', 'clave').value || malCampo(campoEn('form-entrar', 'clave'), 'Escribí tu clave.');
  });
  formulario('form-crear', async () => {
    try { await api.crearConMail(mailDe('form-crear'), campoEn('form-crear', 'clave').value); } catch (e) {
      if ((e as { code?: string })?.code !== 'auth/email-already-in-use') throw e;
      campoEn('form-entrar', 'mail').value = mailDe('form-crear');
      abrir('entrar');
      aviso('cuenta-error', 'Ese mail ya tiene una cuenta. Escribí tu clave, o tocá “Me olvidé la clave”.');
    }
  }, () => mailSirve('form-crear') && claveNuevaSirve('form-crear'));

  // ── Olvidé la clave ──
  /** Después de mandar un mail hay que esperar un poco para pedir otro. */
  const esperarPara = (id: string) => {
    const b = $<HTMLButtonElement>(id);
    if (b.disabled) return;
    const texto = b.textContent; let faltan = 30;
    const mostrar = () => { b.textContent = `Mandar de nuevo en ${faltan} segundos`; };
    b.disabled = true; mostrar();
    const t = window.setInterval(() => {
      faltan -= 1; mostrar();
      if (faltan <= 0) { window.clearInterval(t); b.disabled = false; b.textContent = texto; }
    }, 1000);
  };
  const pedirClave = async () => {
    const mail = mailDe('form-olvide');
    await api.recuperarClave(mail);
    $('olvide-mail').textContent = mail;
    if (actual !== 'olvide-listo') abrir('olvide-listo');
    esperarPara('olvide-otra');
  };
  formulario('form-olvide', pedirClave, () => mailSirve('form-olvide'));
  $('olvide-otra').addEventListener('click', async () => {
    aviso('cuenta-error');
    try { await pedirClave(); aviso('cuenta-ok', 'Te lo mandamos de nuevo.'); } catch (e) { falla(e); }
  });

  // ── Enlaces de los mails: /cuenta?mode=resetPassword&oobCode=… (los arma Firebase) ──
  const params = new URLSearchParams(location.search);
  let enlace = params.get('mode') && params.get('oobCode') ? { modo: params.get('mode')!, codigo: params.get('oobCode')! } : null;
  let enEnlace = !!enlace; // mientras se atiende el enlace, el ingreso no cambia de pantalla por su cuenta
  let sesionActual: { mail: string } | null | undefined; // undefined: todavía no se sabe
  const soltarEnlace = () => {
    enlace = null;
    ['mode', 'oobCode', 'apiKey', 'lang', 'continueUrl'].forEach((k) => params.delete(k));
    history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : ''));
  };
  const abrirEnlace = async () => {
    const { modo, codigo } = enlace!;
    try {
      if (modo === 'resetPassword') {
        const mail = await api.mailDelEnlace(codigo);
        $('nueva-mail').textContent = mail; campoEn('form-nueva', 'mail').value = mail;
        return vista('clave-nueva');
      }
      await api.confirmarMail(codigo);
      soltarEnlace();
      vista('mail-confirmado');
    } catch (e) {
      if (!enlaceNoSirve(e)) return noAnda(e, () => void abrirEnlace());
      $('vencido-otro').hidden = modo !== 'resetPassword'; // el de confirmar se vuelve a pedir desde adentro
      soltarEnlace();
      vista('enlace-vencido');
    }
  };
  formulario('form-nueva', async () => {
    const mail = mailDe('form-nueva'); const clave = campoEn('form-nueva', 'clave').value;
    try { await api.cambiarClave(enlace!.codigo, clave); } catch (e) {
      if (!enlaceNoSirve(e)) throw e;
      soltarEnlace();
      return vista('enlace-vencido');
    }
    soltarEnlace();
    enEnlace = false;
    alEntrar = 'Listo, ya tenés tu clave nueva.';
    try { await api.entrarConMail(mail, clave); } catch (e) {
      // La clave ya se cambió: solo falta entrar.
      alEntrar = '';
      campoEn('form-entrar', 'mail').value = mail;
      vista('entrar');
      aviso('cuenta-ok', 'Listo, ya cambiaste la clave. Ahora entrá.');
      if (sinSenal(e)) falla(e);
    }
  }, () => claveNuevaSirve('form-nueva'));
  $('vencido-otro').addEventListener('click', () => { enEnlace = false; abrir('olvide'); });
  raiz.querySelectorAll('[data-ingreso]').forEach((b) => b.addEventListener('click', () => {
    enEnlace = false;
    if (history.state?.cuenta) history.back(); else if (sesionActual !== undefined) void alSesion();
  }));

  // ── Sin internet, o el servidor no contesta: se dice y se prueba de nuevo, sin sacarlo de su cuenta ──
  let reintentar = () => location.reload();
  const noAnda = (e: unknown, otra: () => void) => {
    const senal = sinSenal(e);
    $('senal-titulo').textContent = senal ? 'No hay internet' : 'Algo no anduvo';
    $('senal-texto').textContent = senal ? 'Fijate la señal o el wifi y probá de nuevo.' : textoDeError(e);
    raiz.querySelectorAll<HTMLElement>('[data-vista="sin-senal"] [data-salir]').forEach((b) => { b.hidden = !sesionActual; });
    reintentar = otra;
    vista('sin-senal');
  };
  $('senal-otra').addEventListener('click', () => { vista('cargando'); reintentar(); });

  raiz.querySelectorAll('[data-salir]').forEach((b) => b.addEventListener('click', () => { api.salir().catch(falla); }));

  // ── Confirmar el mail (solo si un gerente lo prendió en Mi Reparto) ──
  const pedirConfirmacion = async () => {
    $('verificar-mail').textContent = mailActual;
    vista('verificar');
    const marca = `lt_mail_enviado_${mailActual}`;
    try { if (sessionStorage.getItem(marca)) return; sessionStorage.setItem(marca, '1'); } catch { /* sin memoria: se manda */ }
    try { await api.mandarConfirmacion(); esperarPara('reenviar'); } catch (e) { try { sessionStorage.removeItem(marca); } catch { /* nada */ } falla(e); }
  };
  $('reenviar').addEventListener('click', async () => {
    aviso('cuenta-error');
    try { await api.mandarConfirmacion(); aviso('cuenta-ok', 'Te lo mandamos de nuevo.'); esperarPara('reenviar'); } catch (e) { falla(e); }
  });
  const yaConfirmo = async (callado = false) => {
    aviso('cuenta-error'); aviso('cuenta-ok');
    try {
      if (await api.mailConfirmado()) await cargarPanel();
      else if (!callado) aviso('cuenta-error', 'Todavía no está confirmado. Abrí el mail y tocá el botón o el enlace.');
    } catch (e) { if (!callado) falla(e); }
  };
  $('ya-verifique').addEventListener('click', () => void yaConfirmo());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && actual === 'verificar') void yaConfirmo(true); });

  // ── Registro: una pregunta por vez ──
  const pasos = [...$('form-registro').querySelectorAll<HTMLElement>('[data-paso]')];
  const FALTA = ['Escribí tu nombre.', 'Escribí el nombre de tu local.', 'Escribí la calle y el número.', 'Escribí tu teléfono con la característica. Por ejemplo: 11 5555 1234.'];
  let paso = 0;
  const campoDe = (i: number) => pasos[i].querySelector('input') as HTMLInputElement;
  const mostrarPaso = (i: number) => {
    paso = i;
    aviso('cuenta-error');
    pasos.forEach((e, n) => { e.hidden = n !== i; });
    $('registro-paso').textContent = `Paso ${i + 1} de ${pasos.length}`;
    $('registro-seguir').textContent = i === pasos.length - 1 ? 'Listo' : 'Seguir';
    $('registro-volver').textContent = i === 0 ? 'Salir' : 'Volver';
    campoDe(i).focus();
  };
  $('registro-volver').addEventListener('click', () => (paso === 0 ? void api.salir() : mostrarPaso(paso - 1)));
  $('form-registro').addEventListener('submit', async (ev) => {
    ev.preventDefault(); aviso('cuenta-error');
    const valor = campoDe(paso).value.trim();
    const digitos = valor.replace(/\D/g, '').length;
    const sirve = paso === 3 ? digitos >= 8 && digitos <= 15 && /^[\d\s()+-]+$/.test(valor) : valor.length >= (paso === 2 ? 5 : 2);
    if (!malCampo(campoDe(paso), sirve ? '' : FALTA[paso]) && !sirve) return;
    if (paso < pasos.length - 1) return mostrarPaso(paso + 1);
    const [nombre, local, direccion, telefono] = pasos.map((_, i) => campoDe(i).value.trim());
    const boton = $<HTMLButtonElement>('registro-seguir');
    boton.disabled = true;
    try { await api.registrar({ nombre, local, direccion, telefono }); await cargarPanel(); } catch (e) { falla(e); } finally { boton.disabled = false; }
  });

  // ── Inicio ──
  const alInicio = () => {
    aviso('cuenta-error'); aviso('cuenta-ok');
    marcarNuevo();
    vista('inicio');
  };
  // Comprobantes que llegaron al chat y todavía no abrió en este aparato.
  const clave = () => `lt_cuenta_visto_${cuenta?.cliente || cuenta?.local || ''}`;
  const visto = () => { try { return localStorage.getItem(clave()) || ''; } catch { return ''; } };
  const nuevo = () => (cuenta?.historial || []).filter((m) => m.comprobanteId && m.en > visto()).at(-1);
  const marcarNuevo = () => { $('ir-nuevo').hidden = !nuevo(); };
  const marcarVisto = (en: string) => { if (en > visto()) { try { localStorage.setItem(clave(), en); } catch { /* sin memoria: se vuelve a avisar */ } } marcarNuevo(); };
  const verMensaje = (m: Mensaje) => { api.comprobante(m.comprobanteId!).then(abrirComprobante).then(() => marcarVisto(m.en)).catch(falla); };
  $('ir-nuevo').addEventListener('click', () => { const m = nuevo(); if (m) verMensaje(m); });
  $('ir-pedir').addEventListener('click', () => { abrir('chat'); if (enMenu) void mandar('1', 'Hacer un pedido'); });
  $('ir-repetir').addEventListener('click', () => { abrir('chat'); void repetirUltimo(); });
  $('ir-chat').addEventListener('click', () => { abrir('chat'); $('chat-msgs').scrollTop = $('chat-msgs').scrollHeight; });
  $('ir-pedidos').addEventListener('click', () => abrir('pedidos'));
  $('ir-comprobantes').addEventListener('click', () => abrir('comprobantes'));

  /** Una lista de a páginas con buscador y filtros: pide solo lo que se ve y "Ver más" trae la siguiente. */
  const lista = <T,>(o: {
    ul: string; vacio: string; mas: string; buscar: string; filtros: Record<string, string>;
    pedir: (f: Filtros) => Promise<Pagina<T>>; dibujar: (x: T) => HTMLElement;
  }) => {
    let siguiente: string | null = null;
    let espera = 0;
    const estado = { cargado: false, cargar: async (_desde: boolean) => {}, reiniciar: () => {} };
    const leerFiltros = (): Filtros => {
      const f: Filtros = { buscar: ($(o.buscar) as HTMLInputElement).value.trim() || undefined, limite: 10 };
      Object.entries(o.filtros).forEach(([k, id]) => { (f as Record<string, unknown>)[k] = ($(id) as HTMLInputElement).value || undefined; });
      return f;
    };
    estado.cargar = async (desdeCero: boolean) => {
      const pedido = ++espera;
      aviso('cuenta-error');
      $(o.mas).setAttribute('disabled', '');
      try {
        const r = await o.pedir({ ...leerFiltros(), cursor: desdeCero ? null : siguiente });
        if (pedido !== espera) return; // llegó una búsqueda más nueva
        if (desdeCero) $(o.ul).replaceChildren();
        r.items.forEach((x) => $(o.ul).append(o.dibujar(x)));
        siguiente = r.siguiente;
        estado.cargado = true;
        $(o.vacio).hidden = $(o.ul).children.length > 0;
        $(o.mas).hidden = !siguiente;
      } catch (e) { falla(e); } finally { $(o.mas).removeAttribute('disabled'); }
    };
    estado.reiniciar = () => {
      espera += 1; siguiente = null; estado.cargado = false;
      $(o.ul).replaceChildren(); $(o.mas).hidden = true; $(o.vacio).hidden = true;
      [o.buscar, ...Object.values(o.filtros)].forEach((id) => { $<HTMLInputElement>(id).value = ''; });
    };
    $(o.mas).addEventListener('click', () => void estado.cargar(false));
    let t: number | undefined;
    [o.buscar, ...Object.values(o.filtros)].forEach((id) => $(id).addEventListener(id === o.buscar ? 'input' : 'change', () => {
      window.clearTimeout(t); t = window.setTimeout(() => void estado.cargar(true), id === o.buscar ? 350 : 0);
    }));
    return estado;
  };

  const boton = (texto: string, accion: () => void, fuerte = false) => {
    const b = el('button', `cb${fuerte ? ' cb--fuerte' : ''}`, texto); b.type = 'button'; b.addEventListener('click', accion); return b;
  };
  const dibujarPedido = (p: Pedido) => {
    const li = el('li', 'cuenta__item');
    const ul = el('ul');
    p.renglones.forEach((r) => ul.append(el('li', undefined, r)));
    const clase = { entregado: ' estado--entregado', 'no-entregado': ' estado--mal' }[p.estado as string] || '';
    li.append(el('strong', undefined, fecha(p.fecha)), el('p', `estado${clase}`, ESTADO_PEDIDO[p.estado]));
    // Lo que está en curso muestra por qué paso va (preparación, listo, entregado). La barra repite lo que dice el texto.
    const va = { pendiente: 1, armado: 2 }[p.estado as string];
    if (va) {
      const barra = el('div', 'avance'); barra.setAttribute('aria-hidden', 'true');
      [1, 2, 3].forEach((n) => barra.append(el('i', n <= va ? 'si' : undefined)));
      li.append(barra);
    }
    li.append(ul);
    if (p.seSigue) li.append(boton('Ver por dónde viene', () => abrirMapa(p), true));
    li.append(boton('Pedir lo mismo', () => { vista('chat'); void repetirPedido(p); }));
    return li;
  };
  // Dónde viene la camioneta: se pregunta cada 30 segundos, solo mientras el mapa está abierto y a la vista.
  const mapa = $<HTMLDialogElement>('mapa-dialogo');
  let reloj: number | undefined;
  let punto = '';
  let google: MapaCamioneta | null = null;
  let vez = 0; // cada vez que se abre: lo que llegue tarde de una anterior no se dibuja
  const soltarMapa = () => { vez += 1; punto = ''; google = null; $('mapa-google').replaceChildren(); $('mapa-google').hidden = true; renovarMarco('mapa-marco'); $('mapa-marco').hidden = true; };
  // El de reserva, sin nuestros colores: cuando no hay clave de Google o Google no responde.
  const mapaDeReserva = (u: Punto) => {
    google = null;
    $('mapa-google').hidden = true;
    const caja = [u.lng - 0.012, u.lat - 0.009, u.lng + 0.012, u.lat + 0.009].map((n) => n.toFixed(4)).join(',');
    renovarMarco('mapa-marco', { src: `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(caja)}&layer=mapnik&marker=${encodeURIComponent(`${u.lat},${u.lng}`)}` });
    $('mapa-marco').hidden = false;
  };
  $('mapa-cerrar').addEventListener('click', () => mapa.close());
  mapa.addEventListener('close', () => { window.clearInterval(reloj); soltarMapa(); });
  const abrirMapa = (p: Pedido) => {
    soltarMapa();
    const esta = vez;
    let ultimo: Punto | null = null;
    const actualizar = async () => {
      if (document.hidden) return;
      try {
        const r = await api.seguimiento(p.id);
        if (esta !== vez) return;
        const u = r.ubicacion;
        if (!u && punto) { soltarMapa(); vez = esta; }
        $('mapa-texto').textContent = u ? `La camioneta estaba cerca de este punto a las ${hora(u.hora)}. Se actualiza solo.`
          : r.estado === 'entregado' ? 'Tu pedido ya fue entregado.'
            : r.estado === 'no-entregado' ? 'No pudimos entregar tu pedido. Escribinos por el chat.'
              : 'Todavía no vemos la camioneta en camino. Dejá esta ventana abierta y te la mostramos cuando salga.';
        if (r.estado === 'entregado' || r.estado === 'no-entregado') window.clearInterval(reloj);
        if (!u || punto === `${u.lat},${u.lng}`) return;
        const primero = !punto;
        punto = `${u.lat},${u.lng}`;
        ultimo = u;
        if (google) google.mover(u);
        else if (primero) {
          $('mapa-google').hidden = false; // Google necesita el lugar ya medido
          const nuevo = await abrirMapaGoogle($('mapa-google'), u, () => { if (esta === vez && ultimo) mapaDeReserva(ultimo); });
          if (esta !== vez || !punto) return;
          google = nuevo;
          if (!nuevo) mapaDeReserva(ultimo);
          else nuevo.mover(ultimo); // pudo moverse mientras cargaba
        } else if (!$('mapa-marco').hidden) mapaDeReserva(u);
      } catch (e) { $('mapa-texto').textContent = textoDeError(e); }
    };
    $('mapa-texto').textContent = 'Buscando la camioneta…';
    mapa.showModal();
    window.clearInterval(reloj);
    reloj = window.setInterval(() => void actualizar(), 30_000);
    void actualizar();
  };

  // El comprobante animado se abre en un marco aislado: no puede tocar la página ni la sesión.
  const dialogo = $<HTMLDialogElement>('comp-dialogo');
  $('comp-cerrar').addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('close', () => { renovarMarco('comp-marco'); });
  let abierto: ReturnType<typeof datosDe> | null = null;
  const numeroDe = (c: Comprobante) => c.id.replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase() || '—';
  const datosDe = (c: Comprobante) => {
    const suelto = (producto: string, importe: number) => ({ producto, kg: null, precioKg: null, importe });
    const deCuenta = c.ajustes.filter((x) => DE_CUENTA.includes(x.tipo));
    const filas = c.renglones.length
      ? [
        ...c.renglones.map((x) => ({ producto: x.producto, kg: x.kg, precioKg: x.precioKg, importe: x.subtotal })),
        ...c.ajustes.filter((x) => !DE_CUENTA.includes(x.tipo)).map((x) => suelto(rotulo(x), x.monto)),
        ...(deCuenta.length ? [suelto('Total de la venta', c.total), ...deCuenta.map((x) => suelto(rotulo(x), x.monto))] : []),
      ]
      : [suelto('Venta', c.total)];
    return {
      cliente: cuenta?.cliente || cuenta?.local || '', numero: numeroDe(c),
      fecha: fechaCorta(c.fecha), total: c.aPagar ?? c.total, filas, saldo: null,
    };
  };
  const abrirComprobante = async (c: Comprobante) => {
    const { htmlComprobanteDigital } = await import('./comprobanteDigital');
    abierto = datosDe(c);
    renovarMarco('comp-marco', { srcdoc: htmlComprobanteDigital(abierto, { logo: await logoComprobante(), fuentesCss: FUENTES, siempre: true }) });
    dialogo.showModal();
  };
  $('comp-guardar').addEventListener('click', async () => {
    if (!abierto) return;
    const b = $<HTMLButtonElement>('comp-guardar');
    b.disabled = true; b.textContent = 'Guardando…';
    try {
      await (await import('./guardar')).guardarComprobante(abierto, await logoComprobante());
      b.textContent = 'Guardado ✓';
    } catch { b.textContent = 'No se pudo. Probar de nuevo'; } finally {
      b.disabled = false;
      window.setTimeout(() => { b.textContent = 'Guardar'; }, 4000);
    }
  });
  const dibujarComprobante = (c: Comprobante) => {
    const li = el('li', 'cuenta__item');
    li.append(el('strong', undefined, fecha(c.fecha)), el('p', 'cuenta__num', `Comprobante N° ${numeroDe(c)}`), el('span', 'cuenta__monto', pesos(c.aPagar ?? c.total)));
    if (c.anulada) li.append(el('p', 'estado estado--mal', 'Anulado'));
    li.append(el('p', undefined, c.renglones.map((x) => x.producto).join(', ')), boton('Ver comprobante', () => { abrirComprobante(c).catch(falla); }));
    return li;
  };

  const pedidos = lista<Pedido>({
    ul: 'pedidos-lista', vacio: 'pedidos-vacio', mas: 'pedidos-mas', buscar: 'pedidos-buscar',
    filtros: { estado: 'pedidos-estado', desde: 'pedidos-desde', hasta: 'pedidos-hasta' }, pedir: (f) => api.pedidos(f), dibujar: dibujarPedido,
  });
  const comprobantes = lista<Comprobante>({
    ul: 'comp-lista', vacio: 'comp-vacio', mas: 'comp-mas', buscar: 'comp-buscar',
    filtros: { desde: 'comp-desde', hasta: 'comp-hasta' }, pedir: (f) => api.comprobantes(f), dibujar: dibujarComprobante,
  });

  // ── Chat ──
  // Botones para no tener que escribir: al empezar, lo más pedido; después, las opciones numeradas que manda el bot.
  let ocupado = false;
  let enMenu = true;
  const alMenu = () => {
    $('chat-opciones').replaceChildren(
      boton('Hacer un pedido', () => void mandar('1', 'Hacer un pedido')),
      ...(cuenta?.estado === 'vinculada' ? [boton('Repetir el último pedido', () => void repetirUltimo())] : []),
      boton('Hablar con una persona', () => void mandar('7', 'Hablar con una persona')),
    );
  };
  const NUMERADA = /^(\d)\. (.+)$/gm;
  const opcionesDe = (texto: string, estado: string) => {
    enMenu = estado === 'menu';
    if (enMenu) return alMenu();
    $('chat-opciones').replaceChildren(
      ...[...texto.matchAll(NUMERADA)].map((m) => boton(m[2], () => void mandar(m[1], m[2]))),
      boton('Empezar de nuevo', () => void mandar('menú', 'Empezar de nuevo')),
    );
  };
  /** Las opciones numeradas se muestran como botones: en la charla sobran. */
  const limpio = (t: string) => t.replace(NUMERADA, '').replace(/^Respondé con el número.*$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
  const burbuja = (texto: string, mio: boolean, extra = '') => {
    const m = el('div', `chat__m${mio ? ' chat__m--yo' : ''}${extra}`, texto);
    $('chat-msgs').append(m); $('chat-msgs').scrollTop = $('chat-msgs').scrollHeight;
    return m;
  };
  const mensaje = (m: Mensaje) => {
    const b = burbuja(m.de === 'bot' ? limpio(m.texto) : m.texto, m.de === 'cliente');
    b.title = hora(m.en);
    if (!m.comprobanteId) return;
    b.append(boton('Ver comprobante', () => verMensaje(m)));
  };
  // Al volver a la página después de un minuto se fija si llegó algo nuevo (por ejemplo, un comprobante).
  let ultimoVisto = '';
  let leido = 0;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || ocupado || !['inicio', ...SECCIONES].includes(actual) || Date.now() - leido < 60_000) return;
    leido = Date.now();
    const de = cuenta;
    try {
      const nueva = await api.miCuenta();
      if (ocupado || !cuenta || cuenta !== de) return;
      const nuevos = (nueva.historial || []).filter((m) => m.comprobanteId && m.en > ultimoVisto);
      nuevos.forEach(mensaje);
      cuenta.historial = nueva.historial;
      marcarNuevo();
      if (nuevos.length) ultimoVisto = nuevos[nuevos.length - 1].en;
    } catch { /* se vuelve a intentar la próxima vez */ }
  });
  /** `texto` es lo que entiende el bot; `visto`, lo que se muestra en la charla. Devuelve false si falló. */
  const mandar = async (texto: string, visto = texto, callado = false) => {
    if (ocupado) return false;
    ocupado = true;
    aviso('cuenta-error');
    burbuja(visto, true);
    const espera = burbuja('Un momento…', false, ' chat__m--espera');
    $('chat-opciones').querySelectorAll('button').forEach((b) => { b.disabled = true; });
    try {
      const r = await api.chat(texto);
      espera.remove();
      if (!callado) r.respuestas.map(limpio).filter(Boolean).forEach((x) => burbuja(x, false));
      opcionesDe(r.respuestas.join('\n'), r.estado);
      return true;
    } catch (e) {
      espera.remove(); falla(e);
      $('chat-opciones').querySelectorAll('button').forEach((b) => { b.disabled = false; });
      return false;
    } finally { ocupado = false; }
  };
  const repetirPedido = async (p: Pedido) => {
    // Si había algo a medias se vuelve al menú, para que no se mezcle.
    if (await mandar('menú', 'Quiero pedir lo mismo', true)) await mandar(p.renglones.join('\n'));
  };
  const repetirUltimo = async () => {
    try {
      const { items } = await api.pedidos({ limite: 1 });
      if (items.length) await repetirPedido(items[0]);
      else burbuja('Todavía no tenés pedidos para repetir.', false);
    } catch (e) { falla(e); }
  };
  $('form-chat').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const campo = (ev.target as HTMLFormElement).elements.namedItem('texto') as HTMLInputElement;
    const texto = campo.value.trim();
    if (!texto || ocupado) return;
    campo.value = '';
    void mandar(texto);
  });

  const cargarPanel = async () => {
    cuenta = await api.miCuenta();
    if (cuenta.faltaMail && await api.mailConfirmado()) cuenta = await api.miCuenta();
    if (cuenta.faltaMail) return pedirConfirmacion();
    // El equipo entra por la misma puerta, pero su parte está en otra página: un cliente nunca la baja.
    if (cuenta.equipo && EN_APP) { alSalir = 'Esta app es para los clientes. Vos tenés otra: pedísela a un gerente.'; return void api.salir(); }
    if (cuenta.equipo) { location.replace('/equipo'); return; }
    if (!cuenta.registrada) { vista('registro'); return mostrarPaso(0); }
    const vinculada = cuenta.estado === 'vinculada';
    $('panel-local').textContent = cuenta.cliente || cuenta.local || '';
    $('panel-pendiente').hidden = cuenta.estado !== 'pendiente';
    const bloqueada = cuenta.estado === 'bloqueada';
    $('panel-bloqueada').hidden = !bloqueada;
    raiz.querySelectorAll<HTMLElement>('[data-activa]').forEach((b) => { b.hidden = bloqueada; });
    raiz.querySelectorAll<HTMLElement>('[data-vinculada]').forEach((b) => { b.hidden = !vinculada; });
    const { resumen } = cuenta;
    // Sin compras en el mes no se muestra un cero.
    $('panel-mes').hidden = !vinculada || !resumen?.compradoDelMes;
    $('t-mes').textContent = vinculada && resumen ? pesos(resumen.compradoDelMes) : '';
    if (vinculada && resumen) {
      const n = resumen.pedidosEnCurso;
      $('t-curso').textContent = n ? `${n} en camino o preparándose` : '';
      $('t-comprobantes').textContent = resumen.comprobantesDelMes ? `${resumen.comprobantesDelMes} este mes` : '';
      $('t-comprado').textContent = `Este mes compraste ${pesos(resumen.compradoDelMes)}.`;
    }
    $('chat-msgs').replaceChildren();
    const previos = cuenta.historial || [];
    ultimoVisto = previos.at(-1)?.en || '';
    leido = Date.now();
    if (!previos.length) burbuja('¡Hola! Escribí tu pedido o tocá un botón.', false);
    previos.forEach(mensaje);
    opcionesDe(previos.length ? previos[previos.length - 1].texto : '', cuenta.chatEstado || 'menu');
    // Al cambiar de persona no puede quedar nada en pantalla de la anterior.
    pedidos.reiniciar(); comprobantes.reiniciar();
    alInicio();
  };

  const alSesion = async () => {
    const sesion = sesionActual;
    aviso('cuenta-error'); aviso('cuenta-ok');
    if (!sesion) { cuenta = null; dialogo.close(); mapa.close(); $('chat-msgs').replaceChildren(); pedidos.reiniciar(); comprobantes.reiniciar(); vista('ingreso'); aviso('cuenta-error', alSalir); alSalir = ''; return; }
    mailActual = sesion.mail;
    vista('cargando');
    try {
      await cargarPanel();
      vaciarClaves();
      if (alEntrar) { aviso('cuenta-ok', alEntrar); alEntrar = ''; }
    } catch (e) { noAnda(e, () => void alSesion()); }
  };
  api.alCambiarSesion((sesion) => {
    sesionActual = sesion;
    if (!enEnlace) void alSesion();
  });
  if (enlace) void abrirEnlace();
};
