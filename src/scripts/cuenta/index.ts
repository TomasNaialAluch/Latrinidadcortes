// La cuenta del cliente: ingreso, registro y panel (chat, pedidos y comprobantes).
// Las listas se piden de a páginas, y solo cuando se abre su pestaña. Los textos de los datos van siempre con
// textContent (nunca como HTML), para que nada de lo que venga de afuera pueda meter código en la página.
import { textoDeError, type Api, type Comprobante, type Cuenta, type Filtros, type Mensaje, type Pagina, type Pedido } from './api';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const pesos = (n: number) => `$ ${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (f: string) => { const [y, m, d] = f.split('-'); return d ? `${d}/${m}/${y}` : f; };
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const ESTADO_PEDIDO = { pendiente: 'En preparación', armado: 'Armado, sale en el reparto', entregado: 'Entregado', 'no-entregado': 'No se pudo entregar' } as const;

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

export const iniciarCuenta = async () => {
  const raiz = $('cuenta');
  const vista = (v: string) => {
    raiz.dataset.vista = v;
    raiz.querySelectorAll<HTMLElement>('[data-solo]').forEach((e) => { e.hidden = e.dataset.solo !== v; });
  };
  const aviso = (id: 'cuenta-error' | 'cuenta-ok', texto = '') => { const e = $(id); e.textContent = texto; e.hidden = !texto; };
  const falla = (e: unknown) => aviso('cuenta-error', textoDeError(e));

  // Con ?demo (solo en desarrollo) se usa un servidor de mentira para probar y sacar capturas.
  const api: Api = import.meta.env.DEV && new URLSearchParams(location.search).has('demo')
    ? (await import('./demo')).crearApiDemo(new URLSearchParams(location.search).get('demo') || 'vinculada')
    : (await import('./api')).crearApi();

  let cuenta: Cuenta | null = null;
  let creando = false;

  // ── Ingreso ──
  $('entrar-google').addEventListener('click', async () => { aviso('cuenta-error'); try { await api.entrarConGoogle(); } catch (e) { falla(e); } });
  $('alternar-crear').addEventListener('click', () => {
    creando = !creando;
    $('alternar-crear').textContent = creando ? 'Ya tengo cuenta: ingresar' : 'No tengo cuenta: crear una';
    $('enviar-ingreso').textContent = creando ? 'Crear cuenta' : 'Ingresar';
    ($('form-ingreso').querySelector('[name=clave]') as HTMLInputElement).autocomplete = creando ? 'new-password' : 'current-password';
  });
  $('form-ingreso').addEventListener('submit', async (ev) => {
    ev.preventDefault(); aviso('cuenta-error');
    const f = new FormData(ev.target as HTMLFormElement);
    const mail = String(f.get('mail') || '').trim(); const clave = String(f.get('clave') || '');
    if (!mail || clave.length < 8) return aviso('cuenta-error', 'Escribí tu mail y una clave de al menos 8 caracteres.');
    try { await api.entrarConMail(mail, clave, creando); } catch (e) { falla(e); }
  });
  $('olvide').addEventListener('click', async () => {
    const mail = String((($('form-ingreso').querySelector('[name=mail]') as HTMLInputElement).value || '')).trim();
    if (!mail) return aviso('cuenta-error', 'Escribí tu mail arriba y volvé a tocar acá.');
    try { await api.recuperarClave(mail); aviso('cuenta-ok', 'Si ese mail tiene cuenta, te mandamos un enlace para cambiar la clave.'); } catch (e) { falla(e); }
  });
  raiz.querySelectorAll('[data-salir]').forEach((b) => b.addEventListener('click', () => api.salir()));
  $('reenviar').addEventListener('click', async () => { try { await api.reenviarVerificacion(); aviso('cuenta-ok', 'Listo, te lo mandamos de nuevo.'); } catch (e) { falla(e); } });
  $('ya-verifique').addEventListener('click', () => location.reload());

  // ── Registro ──
  $('form-registro').addEventListener('submit', async (ev) => {
    ev.preventDefault(); aviso('cuenta-error');
    const f = new FormData(ev.target as HTMLFormElement);
    const dato = (k: string) => String(f.get(k) || '').trim();
    try {
      await api.registrar({ nombre: dato('nombre'), local: dato('local'), direccion: dato('direccion'), telefono: dato('telefono') });
      await cargarPanel();
    } catch (e) { falla(e); }
  });

  // ── Panel ──
  const tab = (nombre: string) => {
    raiz.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === nombre)));
    raiz.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== nombre; });
    if (nombre === 'pedidos' && !pedidos.cargado) void pedidos.cargar(true);
    if (nombre === 'comprobantes' && !comprobantes.cargado) void comprobantes.cargar(true);
  };
  raiz.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => tab(b.dataset.tab!)));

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

  const dibujarPedido = (p: Pedido) => {
    const li = el('li', 'cuenta__item');
    const cab = el('header');
    cab.append(el('span', undefined, fecha(p.fecha)), el('span', 'cuenta__etq', ESTADO_PEDIDO[p.estado]));
    const ul = el('ul');
    p.renglones.forEach((r) => ul.append(el('li', undefined, r)));
    const repetir = el('button', 'cuenta__accion', 'Repetir este pedido');
    repetir.type = 'button';
    repetir.addEventListener('click', () => { tab('chat'); void repetirPedido(p); });
    const acciones = el('div', 'cuenta__acciones');
    if (p.seSigue) {
      const seguir = el('button', 'cuenta__accion cuenta__accion--fuerte', 'Ver por dónde viene');
      seguir.type = 'button';
      seguir.addEventListener('click', () => abrirMapa(p));
      acciones.append(seguir);
    }
    acciones.append(repetir);
    li.append(cab, ul, acciones);
    return li;
  };
  // Dónde viene la camioneta: se pregunta cada 30 segundos, solo mientras el mapa está abierto y a la vista.
  const mapa = $<HTMLDialogElement>('mapa-dialogo');
  let reloj: number | undefined;
  let punto = '';
  $('mapa-cerrar').addEventListener('click', () => mapa.close());
  mapa.addEventListener('close', () => { window.clearInterval(reloj); punto = ''; $<HTMLIFrameElement>('mapa-marco').removeAttribute('src'); });
  const abrirMapa = (p: Pedido) => {
    const actualizar = async () => {
      if (document.hidden) return;
      try {
        const r = await api.seguimiento(p.id);
        if (!mapa.open) return;
        const u = r.ubicacion;
        $('mapa-marco').hidden = !u;
        $('mapa-texto').textContent = u ? `La camioneta estaba cerca de este punto a las ${hora(u.hora)}. Se actualiza solo.`
          : r.estado === 'entregado' ? 'Tu pedido ya fue entregado.'
            : r.estado === 'no-entregado' ? 'No pudimos entregar tu pedido. Escribinos por el chat.'
              : 'Todavía no vemos la camioneta en camino. Dejá esta ventana abierta y te la mostramos cuando salga.';
        if (r.estado === 'entregado' || r.estado === 'no-entregado') window.clearInterval(reloj);
        if (u && punto !== `${u.lat},${u.lng}`) {
          punto = `${u.lat},${u.lng}`;
          const caja = [u.lng - 0.012, u.lat - 0.009, u.lng + 0.012, u.lat + 0.009].map((n) => n.toFixed(4)).join(',');
          $<HTMLIFrameElement>('mapa-marco').src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(caja)}&layer=mapnik&marker=${encodeURIComponent(punto)}`;
        }
      } catch (e) { $('mapa-texto').textContent = textoDeError(e); }
    };
    $('mapa-texto').textContent = 'Buscando la camioneta…';
    $('mapa-marco').hidden = true;
    mapa.showModal();
    window.clearInterval(reloj);
    reloj = window.setInterval(() => void actualizar(), 30_000);
    void actualizar();
  };

  // El comprobante animado se abre en un marco aislado: no puede tocar la página ni la sesión.
  const dialogo = $<HTMLDialogElement>('comp-dialogo');
  $('comp-cerrar').addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('close', () => { $<HTMLIFrameElement>('comp-marco').srcdoc = ''; });
  const abrirComprobante = async (c: Comprobante) => {
    const { htmlComprobanteDigital } = await import('./comprobanteDigital');
    const suelto = (producto: string, importe: number) => ({ producto, kg: null, precioKg: null, importe });
    const deCuenta = c.ajustes.filter((x) => DE_CUENTA.includes(x.tipo));
    const filas = c.renglones.length
      ? [
        ...c.renglones.map((x) => ({ producto: x.producto, kg: x.kg, precioKg: x.precioKg, importe: x.subtotal })),
        ...c.ajustes.filter((x) => !DE_CUENTA.includes(x.tipo)).map((x) => suelto(rotulo(x), x.monto)),
        ...(deCuenta.length ? [suelto('Total de la venta', c.total), ...deCuenta.map((x) => suelto(rotulo(x), x.monto))] : []),
      ]
      : [suelto('Venta', c.total)];
    $<HTMLIFrameElement>('comp-marco').srcdoc = htmlComprobanteDigital(
      { cliente: cuenta?.cliente || cuenta?.local || '', numero: c.id.replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase() || '—', fecha: fecha(c.fecha), total: c.aPagar ?? c.total, filas, saldo: null },
      { logo: await logoComprobante(), fuentesCss: FUENTES, siempre: true },
    );
    dialogo.showModal();
  };
  const dibujarComprobante = (c: Comprobante) => {
    const li = el('li', 'cuenta__item');
    const cab = el('header');
    cab.append(el('span', undefined, fecha(c.fecha)), el('span', undefined, pesos(c.aPagar ?? c.total)));
    li.append(cab);
    if (c.anulada) li.append(el('span', 'cuenta__etq cuenta__etq--anulada', 'Anulado'));
    if (c.renglones.length) li.append(el('p', 'cuenta__nota', c.renglones.map((x) => x.producto).join(', ')));
    const ver = el('button', 'cuenta__accion', 'Ver comprobante');
    ver.type = 'button';
    ver.addEventListener('click', () => { abrirComprobante(c).catch(falla); });
    li.append(ver);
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
  const botones = (opciones: [string, () => void][]) => {
    $('chat-opciones').replaceChildren(...opciones.map(([texto, accion]) => {
      const b = el('button', 'chat__op', texto); b.type = 'button'; b.addEventListener('click', accion); return b;
    }));
  };
  const alMenu = () => {
    const vinculada = cuenta?.estado === 'vinculada';
    botones([
      ['Hacer un pedido', () => void mandar('1', 'Hacer un pedido')],
      ...(vinculada ? [['Repetir el último', () => void repetirUltimo()] as [string, () => void]] : []),
      ['Pedir presupuesto', () => void mandar('2', 'Pedir presupuesto')],
      ['Hablar con una persona', () => void mandar('7', 'Hablar con una persona')],
    ]);
  };
  const opcionesDe = (texto: string, estado: string) => {
    if (estado === 'menu') return alMenu();
    const numeradas = [...texto.matchAll(/^(\d)\. (.+)$/gm)].map((m): [string, () => void] => [m[2], () => void mandar(m[1], m[2])]);
    botones([...numeradas, ['Volver al menú', () => void mandar('menú', 'Volver al menú')]]);
  };
  const burbuja = (texto: string, mio: boolean, extra = '') => {
    const m = el('div', `chat__m${mio ? ' chat__m--yo' : ''}${extra}`, texto);
    $('chat-msgs').append(m); $('chat-msgs').scrollTop = $('chat-msgs').scrollHeight;
    return m;
  };
  const mensaje = (m: Mensaje) => {
    const b = burbuja(m.texto, m.de === 'cliente');
    b.title = hora(m.en);
    if (!m.comprobanteId) return;
    const ver = el('button', 'cuenta__accion chat__comp', 'Ver comprobante');
    ver.type = 'button';
    ver.addEventListener('click', () => { api.comprobante(m.comprobanteId!).then(abrirComprobante).catch(falla); });
    b.append(ver);
  };
  // Al volver a la página después de un minuto se fija si llegó algo nuevo (por ejemplo, un comprobante).
  let ultimoVisto = '';
  let leido = 0;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || ocupado || raiz.dataset.vista !== 'panel' || Date.now() - leido < 60_000) return;
    leido = Date.now();
    const de = cuenta;
    try {
      const nueva = await api.miCuenta();
      if (ocupado || cuenta !== de) return;
      const nuevos = (nueva.historial || []).filter((m) => m.comprobanteId && m.en > ultimoVisto);
      nuevos.forEach(mensaje);
      if (nuevos.length) ultimoVisto = nuevos[nuevos.length - 1].en;
    } catch { /* se vuelve a intentar la próxima vez */ }
  });
  /** `texto` es lo que entiende el bot; `visto`, lo que se muestra en la charla. Devuelve false si falló. */
  const mandar = async (texto: string, visto = texto) => {
    if (ocupado) return false;
    ocupado = true;
    aviso('cuenta-error');
    burbuja(visto, true);
    const espera = burbuja('Escribiendo…', false, ' chat__m--espera');
    try {
      const r = await api.chat(texto);
      espera.remove();
      r.respuestas.forEach((x) => burbuja(x, false));
      opcionesDe(r.respuestas.join('\n'), r.estado);
      return true;
    } catch (e) { espera.remove(); falla(e); return false; } finally { ocupado = false; }
  };
  const repetirPedido = async (p: Pedido) => {
    // Si había algo a medias se vuelve al menú, para que no se mezcle.
    if (await mandar('menú', 'Quiero repetir un pedido')) await mandar(p.renglones.join('\n'));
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
    if (!cuenta.registrada) return vista('registro');
    const vinculada = cuenta.estado === 'vinculada';
    $('panel-local').textContent = cuenta.cliente || cuenta.local || '';
    $('panel-quien').textContent = cuenta.nombre ? `Hola, ${cuenta.nombre}` : '';
    $('panel-pendiente').hidden = cuenta.estado !== 'pendiente';
    const bloqueada = cuenta.estado === 'bloqueada';
    $('panel-bloqueada').hidden = !bloqueada;
    $('panel-secciones').hidden = bloqueada;
    $('totales').hidden = !vinculada;
    raiz.querySelectorAll<HTMLElement>('[data-vinculada]').forEach((b) => { b.hidden = !vinculada; });
    if (vinculada && cuenta.resumen) {
      $('t-curso').textContent = String(cuenta.resumen.pedidosEnCurso);
      $('t-comprobantes').textContent = String(cuenta.resumen.comprobantesDelMes);
      $('t-comprado').textContent = pesos(cuenta.resumen.compradoDelMes);
    }
    $('chat-msgs').replaceChildren();
    const previos = cuenta.historial || [];
    ultimoVisto = previos.at(-1)?.en || '';
    leido = Date.now();
    if (!previos.length) burbuja('¡Hola! Contame qué necesitás. Podés escribir tu pedido con tus palabras o tocar una opción.', false);
    previos.forEach(mensaje);
    opcionesDe(previos.length ? previos[previos.length - 1].texto : '', cuenta.chatEstado || 'menu');
    // Al cambiar de persona no puede quedar nada en pantalla de la anterior.
    pedidos.reiniciar(); comprobantes.reiniciar();
    tab('chat');
    vista('panel');
  };

  api.alCambiarSesion(async (sesion) => {
    aviso('cuenta-error'); aviso('cuenta-ok');
    if (!sesion) { cuenta = null; dialogo.close(); mapa.close(); $('chat-msgs').replaceChildren(); pedidos.reiniciar(); comprobantes.reiniciar(); return vista('ingreso'); }
    if (!sesion.verificado) return vista('verificar');
    vista('cargando');
    try { await cargarPanel(); } catch (e) { falla(e); vista('ingreso'); }
  });
};
