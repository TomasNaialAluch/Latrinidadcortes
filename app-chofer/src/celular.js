// Lo que la app le pide a Android: la ubicación con la pantalla apagada, los avisos y el botón "atrás".
import { useCallback, useEffect, useRef, useState } from 'react';
import { CapacitorHttp, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { armarPosicion, cortarPosicion, debeEnviar, pedidoDePosicion } from 'mireparto-react/src/compartido/chofer.js';
import { corresponde, debeCortar } from './jornada';

const Ubicacion = registerPlugin('BackgroundGeolocation');
const Bateria = registerPlugin('Bateria'); // android/.../BateriaPlugin.java
const EN_CURSO = 'chofer_reparto_en_curso'; // { repartoId, fecha, desde }: si Android cierra la app, al abrirla sigue sola
const BASE = import.meta.env.VITE_PRUEBA === 'emulador' ? `http://${import.meta.env.VITE_PRUEBA_COMPU || 'localhost'}:8080` : undefined;
const REINTENTO_MS = 20_000;

const leer = () => { try { return JSON.parse(localStorage.getItem(EN_CURSO)); } catch { return null; } };
const guardar = (v) => { if (v) localStorage.setItem(EN_CURSO, JSON.stringify(v)); else localStorage.removeItem(EN_CURSO); };

/** Igual que useCompartirUbicacion de la página, pero la toma Android: sigue con la pantalla apagada o en Google Maps. */
export const useUbicacion = ({ repartoId, fecha, chofer, nombre, alMover, terminado }) => {
  const [activa, setActiva] = useState(false);
  const [error, setError] = useState('');
  const [sinPermiso, setSinPermiso] = useState(false);
  const sesion = useRef(null); // { id, vigilante, desde, ultima, intento, termino }
  const vivo = useRef({});
  vivo.current = { alMover, terminado };

  const detener = useCallback(() => {
    const s = sesion.current;
    if (!s) return;
    sesion.current = null;
    guardar(null);
    setActiva(false);
    if (s.vigilante) Ubicacion.removeWatcher({ id: s.vigilante }).catch(() => {});
    cortarPosicion(s.id).catch(() => {}); // aunque en esta vuelta no haya mandado nada: pudo mandar antes de que Android cerrara la app
  }, []);

  const iniciar = useCallback(async () => {
    if (!repartoId || sesion.current) return;
    const antes = leer();
    const s = { id: repartoId, desde: corresponde(antes, repartoId, fecha) ? antes.desde : Date.now(), ultima: null, intento: 0, termino: 0 };
    sesion.current = s;
    setError(''); setSinPermiso(false); setActiva(true);
    guardar({ repartoId, fecha, desde: s.desde });
    await LocalNotifications.requestPermissions().catch(() => {}); // sin avisos igual anda
    if (sesion.current !== s) return;

    const mandar = async (pos, punto) => {
      const ahora = Date.now();
      if (ahora - s.intento < REINTENTO_MS || !debeEnviar(s.ultima, punto, ahora)) return;
      s.intento = ahora;
      try {
        const p = await pedidoDePosicion(s.id, armarPosicion({ coords: pos }, { repartoId: s.id, fecha, chofer, nombre }), BASE);
        if (sesion.current !== s) return;
        const r = await CapacitorHttp.post({ ...p, connectTimeout: 15000, readTimeout: 15000 });
        if (r.status >= 300) throw new Error(`La base contestó ${r.status}`);
        s.ultima = { ...punto, en: ahora };
        // Si tocó "Terminar" mientras salía este punto, hay que volver a cortarla: la última escritura es la que queda.
        if (sesion.current !== s) cortarPosicion(s.id).catch(() => {});
      } catch (e) { console.warn('No salió la posición, se prueba de nuevo:', e?.message); }
    };
    const recibir = (pos, e) => {
      if (sesion.current !== s) return;
      if (e) {
        if (e.code === 'NOT_AUTHORIZED') {
          detener();
          setSinPermiso(true);
          setError('Para empezar, prendé la ubicación del celular y dale permiso a esta app.');
        } else setError('No se pudo tomar la ubicación. Se sigue intentando.');
        return;
      }
      if (!pos) return;
      setError('');
      const ahora = Date.now();
      s.termino = vivo.current.terminado ? s.termino || ahora : 0;
      if (debeCortar({ desde: s.desde, termino: s.termino, ahora })) { detener(); return; }
      const punto = { lat: pos.latitude, lng: pos.longitude };
      vivo.current.alMover?.({ ...punto, precision: pos.accuracy });
      mandar({ latitude: pos.latitude, longitude: pos.longitude, accuracy: pos.accuracy, speed: pos.speed ?? undefined, heading: pos.bearing ?? undefined }, punto);
    };
    try {
      const id = await Ubicacion.addWatcher({
        backgroundTitle: 'Reparto en curso', backgroundMessage: 'La Trinidad ve por dónde vas. Se corta al terminar el reparto.',
        requestPermissions: true, stale: false, distanceFilter: 0,
      }, recibir);
      if (sesion.current === s) s.vigilante = id; else Ubicacion.removeWatcher({ id }).catch(() => {});
      Bateria.pedir().catch(() => {}); // que el ahorro de batería no la corte; Android pregunta una sola vez
    } catch (e) {
      if (e?.code === 'NOT_AUTHORIZED') recibir(null, e);
      else if (sesion.current === s) { console.error('No arrancó la ubicación:', e); detener(); setError('No se pudo prender la ubicación. Tocá de nuevo para empezar.'); }
    }
  }, [repartoId, fecha, chofer, nombre, detener]);

  // Android cerró la app en medio del reparto: al abrirla, sigue.
  useEffect(() => { if (corresponde(leer(), repartoId, fecha)) iniciar(); }, [repartoId, fecha]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => detener, [repartoId, detener]);
  return { activa, error, iniciar, detener, abrirPermisos: sinPermiso ? () => Ubicacion.openSettings() : null };
};

const CANAL = 'llegadas';
let canal = null;
let numero = 1;
/** El aviso del celular: suena y vibra aunque esté en Google Maps. Al tocarlo se abre ese cliente. */
export const avisar = async (tipo, parada) => {
  try {
    canal ||= LocalNotifications.createChannel({ id: CANAL, name: 'Llegadas', importance: 5, vibration: true }).catch(() => {});
    await canal;
    numero += 1;
    await LocalNotifications.schedule({ notifications: [{
      id: numero, channelId: CANAL, extra: { pedido: parada.id },
      title: tipo === 'llegando' ? `Estás llegando a ${parada.nombre}` : `¿Ya le entregaste a ${parada.nombre}?`,
      body: tipo === 'llegando' ? parada.detalle || 'Tocá para ver el pedido.' : 'Tocá para anotarlo.',
    }] });
  } catch (e) { console.warn('No salió el aviso:', e?.message); }
};
export const alTocarAviso = (abrir) => {
  const oyente = LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    if (notification?.extra?.pedido) abrir(notification.extra.pedido);
  });
  return () => { oyente.then((o) => o.remove()).catch(() => {}); };
};
