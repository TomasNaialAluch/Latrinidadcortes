// Conexión con Firebase para la cuenta del cliente.
// El cliente NUNCA lee la base: todo pasa por funciones del servidor, que revisan quién es y qué puede ver.
// (La clave web de Firebase es pública por diseño: lo que protege son las reglas y las funciones.)
import { initializeApp } from 'firebase/app';
import {
  applyActionCode, confirmPasswordReset, connectAuthEmulator, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, onAuthStateChanged,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, verifyPasswordResetCode, type User,
} from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

export type Estado = 'pendiente' | 'vinculada' | 'bloqueada';
export interface Mensaje { de: 'cliente' | 'bot'; texto: string; en: string; comprobanteId?: string }
export interface Cuenta {
  registrada: boolean;
  faltaMail?: boolean; // un gerente prendió "pedir que confirmen el mail" y todavía no lo confirmó
  equipo?: boolean; // trabaja en La Trinidad: su lugar es /equipo
  estado?: Estado; nombre?: string; local?: string; direccion?: string; telefono?: string; emailVerificado?: boolean;
  cliente?: string;
  resumen?: { pedidosEnCurso: number; comprobantesDelMes: number; compradoDelMes: number };
  historial?: Mensaje[];
  chatEstado?: string;
}
export interface Pedido { id: string; fecha: string; estado: 'pendiente' | 'armado' | 'entregado' | 'no-entregado'; renglones: string[]; seSigue?: boolean }
export interface Seguimiento { estado: Pedido['estado']; ubicacion: { lat: number; lng: number; hora: string } | null }
export interface Renglon { producto: string; kg: number; precioKg: number; subtotal: number }
export interface Comprobante {
  id: string; fecha: string; total: number; aPagar: number | null; anulada: boolean; renglones: Renglon[];
  ajustes: { tipo: string; motivo: string; monto: number }[];
}
export interface Pagina<T> { items: T[]; siguiente: string | null }
export interface Filtros { buscar?: string; estado?: string; desde?: string; hasta?: string; cursor?: string | null; limite?: number }
export interface Registro { nombre: string; local: string; direccion: string; telefono: string }

export interface Api {
  alCambiarSesion(cb: (sesion: { mail: string } | null) => void): void;
  entrarConGoogle(): Promise<void>;
  entrarConMail(mail: string, clave: string): Promise<void>;
  crearConMail(mail: string, clave: string): Promise<void>;
  mandarConfirmacion(): Promise<void>;
  /** ¿Ya confirmó el mail? Lo vuelve a preguntar, por si lo acaba de hacer en otra ventana. */
  mailConfirmado(): Promise<boolean>;
  /** Manda el mail para elegir otra clave. No dice si ese mail tiene cuenta o no. */
  recuperarClave(mail: string): Promise<void>;
  /** De quién es el enlace del mail, o error si venció o ya se usó. */
  mailDelEnlace(codigo: string): Promise<string>;
  /** Guarda la clave nueva y cierra la sesión que hubiera en este aparato. */
  cambiarClave(codigo: string, clave: string): Promise<void>;
  confirmarMail(codigo: string): Promise<void>;
  salir(): Promise<void>;
  miCuenta(): Promise<Cuenta>;
  registrar(datos: Registro): Promise<void>;
  chat(texto: string): Promise<{ respuestas: string[]; estado: string }>;
  pedidos(f: Filtros): Promise<Pagina<Pedido>>;
  comprobante(id: string): Promise<Comprobante>;
  seguimiento(id: string): Promise<Seguimiento>;
  comprobantes(f: Filtros): Promise<Pagina<Comprobante>>;
}

const REAL = {
  apiKey: 'AIzaSyDXnnN0kwZxmcPZjO8IRgoCm6cP89Lmk0E',
  authDomain: 'mireparto-14d64.firebaseapp.com',
  projectId: 'mireparto-14d64',
  appId: '1:1013979230857:web:265c727117a25c9ee10c58',
};

// Versión de prueba (PUBLIC_PRUEBA): usa OTRA base, nunca la real. Vale "emulador" (la base corre en esta compu) o los datos
// de un proyecto de Firebase aparte, en JSON. Es la misma que VITE_PRUEBA en Mi Reparto (README-VERSION-DE-PRUEBA.md de Reparto).
const PRUEBA: string = import.meta.env.PUBLIC_PRUEBA || '';
export const ES_PRUEBA = !!PRUEBA;
const EMULADOR = PRUEBA === 'emulador';
const configuracion = () => {
  if (!ES_PRUEBA) return REAL;
  const c = EMULADOR ? { apiKey: 'prueba', projectId: 'demo-prueba' } : JSON.parse(PRUEBA);
  if (!c.projectId || c.projectId === REAL.projectId) throw new Error('La versión de prueba no puede usar la base real.');
  return c;
};

/** Los que trabajan acá entran con un usuario sin mail ("juan"). Es el dominio de src/utils/usuarioEquipo.js en Reparto. */
export const mailDeIngreso = (t: string) => (t.includes('@') ? t : `${t.toLowerCase()}@equipo.latrinidad.invalid`);

export const crearApi = (): Api => {
  const app = initializeApp(configuracion());
  const auth = getAuth(app);
  auth.languageCode = 'es';
  const funciones = getFunctions(app, 'southamerica-east1');
  if (EMULADOR) {
    connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true });
    connectFunctionsEmulator(funciones, location.hostname, 5001);
  }
  const llamar = <E, S>(nombre: string) => async (datos?: E): Promise<S> => (await httpsCallable<E, S>(funciones, nombre)(datos)).data;
  const usuario = (): User => {
    if (!auth.currentUser) throw new Error('Ingresá para continuar.');
    return auth.currentUser;
  };
  return {
    alCambiarSesion: (cb) => {
      onAuthStateChanged(auth, (u) => cb(u ? { mail: u.email || '' } : null));
    },
    entrarConGoogle: async () => { await signInWithPopup(auth, new GoogleAuthProvider()); },
    entrarConMail: async (mail, clave) => { await signInWithEmailAndPassword(auth, mailDeIngreso(mail), clave); },
    crearConMail: async (mail, clave) => { await createUserWithEmailAndPassword(auth, mail, clave); },
    mandarConfirmacion: async () => { await sendEmailVerification(usuario()); },
    mailConfirmado: async () => {
      const u = usuario();
      await u.reload();
      if (u.emailVerified) await u.getIdToken(true); // el servidor lo lee de acá
      return u.emailVerified;
    },
    recuperarClave: async (mail) => {
      await sendPasswordResetEmail(auth, mail).catch((e) => { if (e?.code !== 'auth/user-not-found') throw e; });
    },
    mailDelEnlace: (codigo) => verifyPasswordResetCode(auth, codigo),
    cambiarClave: async (codigo, clave) => {
      await confirmPasswordReset(auth, codigo, clave);
      if (auth.currentUser) await signOut(auth);
    },
    confirmarMail: async (codigo) => {
      await applyActionCode(auth, codigo);
      await auth.authStateReady();
      if (auth.currentUser) await auth.currentUser.reload().then(() => auth.currentUser?.getIdToken(true)).catch(() => {});
    },
    salir: async () => { await signOut(auth); },
    miCuenta: llamar<void, Cuenta>('clienteMiCuenta'),
    registrar: async (datos) => { await llamar<Registro, unknown>('clienteRegistrar')(datos); },
    chat: (texto) => llamar<{ texto: string }, { respuestas: string[]; estado: string }>('clienteChat')({ texto }),
    pedidos: llamar<Filtros, Pagina<Pedido>>('clientePedidos'),
    comprobante: async (id) => (await llamar<{ id: string }, { comprobante: Comprobante }>('clienteComprobante')({ id })).comprobante,
    seguimiento: (id) => llamar<{ id: string }, Seguimiento>('clienteSeguimiento')({ id }),
    comprobantes: llamar<Filtros, Pagina<Comprobante>>('clienteComprobantes'),
  };
};

/** Enlace de un mail: vencido, ya usado, o de una cuenta que no existe más. */
export const enlaceNoSirve = (e: unknown) =>
  /^auth\/(expired-action-code|invalid-action-code|user-not-found|user-disabled|missing-code|missing-oob-code)$/.test(String((e as { code?: string })?.code));

/** ¿Falló porque no hay internet? */
export const sinSenal = (e: unknown) => {
  const codigo = String((e as { code?: string })?.code || '');
  return !navigator.onLine || codigo === 'auth/network-request-failed' || codigo === 'functions/unavailable';
};

/** Mensajes de error de Firebase en castellano, sin nombres técnicos. */
export const textoDeError = (e: unknown): string => {
  if (sinSenal(e)) return 'No hay internet. Fijate la señal o el wifi y probá de nuevo.';
  const codigo = String((e as { code?: string })?.code || '');
  const noCoincide = 'El mail o la clave no están bien. Fijate las mayúsculas y probá de nuevo.';
  const tabla: Record<string, string> = {
    'auth/invalid-credential': noCoincide,
    'auth/wrong-password': noCoincide,
    'auth/user-not-found': noCoincide,
    'auth/user-disabled': 'Esa cuenta está bloqueada. Escribinos por WhatsApp al 11 7350-8899 y lo vemos.',
    'auth/email-already-in-use': 'Ese mail ya tiene una cuenta. Entrá con tu clave.',
    'auth/weak-password': 'La clave tiene que tener 8 letras o números, o más.',
    'auth/password-does-not-meet-requirements': 'Esa clave es muy fácil. Probá con una más larga, con letras y números.',
    'auth/invalid-email': 'Ese mail no está bien escrito.',
    'auth/too-many-requests': 'Probaste muchas veces. Esperá unos minutos y probá de nuevo.',
    'auth/popup-closed-by-user': 'Se cerró la ventana de Google. Probá de nuevo.',
    'auth/cancelled-popup-request': 'Se cerró la ventana de Google. Probá de nuevo.',
    'auth/popup-blocked': 'No se pudo abrir la ventana de Google. Entrá con tu mail y una clave.',
    'auth/unauthorized-domain': 'Google todavía no está habilitado acá. Entrá con tu mail y una clave.',
    'auth/operation-not-allowed': 'Esta forma de entrar todavía no está habilitada.',
  };
  if (tabla[codigo]) return tabla[codigo];
  const m = String((e as { message?: string })?.message || '').replace(/^.*?:\s*/, '');
  // Los errores de nuestras funciones ya vienen en castellano. "internal" es una falla del servidor: no se muestra.
  return codigo.startsWith('functions/') && m && !/^internal$/i.test(m) ? m : 'No se pudo. Probá de nuevo en un momento.';
};
