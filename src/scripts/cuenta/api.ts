// Conexión con Firebase para la cuenta del cliente.
// El cliente NUNCA lee la base: todo pasa por funciones del servidor, que revisan quién es y qué puede ver.
// (La clave web de Firebase es pública por diseño: lo que protege son las reglas y las funciones.)
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, onAuthStateChanged, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, type User,
} from 'firebase/auth';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

export type Estado = 'pendiente' | 'vinculada' | 'bloqueada';
export interface Mensaje { de: 'cliente' | 'bot'; texto: string; en: string; comprobanteId?: string }
export interface Cuenta {
  registrada: boolean;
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
  alCambiarSesion(cb: (sesion: { mail: string; verificado: boolean } | null) => void): void;
  entrarConGoogle(): Promise<void>;
  entrarConMail(mail: string, clave: string, crear: boolean): Promise<{ hayQueVerificar: boolean }>;
  reenviarVerificacion(): Promise<void>;
  recuperarClave(mail: string): Promise<void>;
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
      onAuthStateChanged(auth, async (u) => {
        if (!u) return cb(null);
        // Quien entra con clave tiene que confirmar su mail; se vuelve a leer por si lo acaba de confirmar.
        const conClave = u.providerData.some((p) => p.providerId === 'password');
        if (conClave && !u.emailVerified) { await u.reload().catch(() => {}); await u.getIdToken(true).catch(() => {}); }
        cb({ mail: u.email || '', verificado: !conClave || u.emailVerified });
      });
    },
    entrarConGoogle: async () => { await signInWithPopup(auth, new GoogleAuthProvider()); },
    entrarConMail: async (mail, clave, crear) => {
      if (crear) {
        const { user } = await createUserWithEmailAndPassword(auth, mail, clave);
        await sendEmailVerification(user);
        return { hayQueVerificar: true };
      }
      const { user } = await signInWithEmailAndPassword(auth, mailDeIngreso(mail), clave);
      return { hayQueVerificar: !user.emailVerified };
    },
    reenviarVerificacion: async () => { await sendEmailVerification(usuario()); },
    recuperarClave: async (mail) => { await sendPasswordResetEmail(auth, mail); },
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

/** Mensajes de error de Firebase en castellano, sin nombres técnicos. */
export const textoDeError = (e: unknown): string => {
  const codigo = String((e as { code?: string })?.code || '');
  const tabla: Record<string, string> = {
    'auth/invalid-credential': 'El mail, el usuario o la clave no son correctos.',
    'auth/wrong-password': 'El mail, el usuario o la clave no son correctos.',
    'auth/user-not-found': 'El mail, el usuario o la clave no son correctos.',
    'auth/email-already-in-use': 'Ese mail ya tiene una cuenta. Probá ingresando.',
    'auth/weak-password': 'La clave tiene que tener al menos 8 caracteres.',
    'auth/invalid-email': 'Ese mail no es válido.',
    'auth/too-many-requests': 'Probaste muchas veces. Esperá un rato.',
    'auth/popup-closed-by-user': 'Cerraste la ventana de Google antes de terminar.',
    'auth/popup-blocked': 'Tu navegador bloqueó la ventana de Google. Permitila y probá de nuevo.',
    'auth/network-request-failed': 'Sin conexión. Revisá tu internet.',
    'auth/unauthorized-domain': 'Este sitio todavía no está habilitado para ingresar.',
    'auth/operation-not-allowed': 'Esta forma de ingresar todavía no está habilitada.',
  };
  if (tabla[codigo]) return tabla[codigo];
  const m = String((e as { message?: string })?.message || '');
  // Los errores de nuestras funciones ya vienen en castellano ("functions/…: texto").
  return codigo.startsWith('functions/') && m ? m.replace(/^.*?:\s*/, '') : 'No se pudo. Probá de nuevo en un momento.';
};
