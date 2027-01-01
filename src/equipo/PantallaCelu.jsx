import { useCallback, useEffect, useRef, useState } from 'react';
import { IconMic, useNotaDeVoz } from 'mireparto-react/src/compartido/gerente.js';
import Charla from './Charla';
import Inicio from './Inicio';
import { tienePendiente } from './charlas';
import { sumarDictado } from './comprobanteCelu';
import { useCharlas } from './useCharlas';
import { usePaso } from './usePaso';
import './celu.css';

// Está pensada para gente grande que no usa mucho el celular: letra y botones grandes, una cosa por vez,
// y botones con palabras en vez de dibujos. Lo complejo queda para la compu.

/**
 * Asistente para el celular: el inicio, y varias charlas abiertas a la vez. Volver al inicio no borra nada.
 * Es la misma lógica y las mismas tarjetas que el asistente de la compu; cambia solo cómo se maneja.
 * `chat({ mensajes, pantalla }, alAvanzar)` devuelve { texto, acciones }. `interpretar({ audio, mime })` devuelve { texto }: sin él,
 * no hay micrófono.
 */
const PantallaCelu = ({ chat, interpretar, alSalir }) => {
  const { paso, ir, volver } = usePaso();
  const { charlas, cambiar, enviar, nueva, mostrarPedidos, cerrar, accion } = useCharlas({ chat, activa: paso.charla });
  const [porCerrar, setPorCerrar] = useState(null); // tiene algo sin confirmar y se tocó "Cerrar"
  const ultimoToque = useRef(0);
  const actual = charlas.find((c) => c.id === paso.charla);

  // Hay un solo micrófono: lo hablado queda escrito en la charla desde la que se tocó, para leerlo y mandarlo.
  const destino = useRef(null);
  const nota = useNotaDeVoz({ interpretar, alTexto: (t) => cambiar(destino.current, (c) => ({ texto: sumarDictado(c.texto, t) })) });
  const { cancelar } = nota;
  const hablar = (id) => { destino.current = id; nota.empezar(); };
  // Al irse a otra charla (también con "atrás") se corta la grabación.
  useEffect(() => { if (destino.current && destino.current !== paso.charla) { destino.current = null; cancelar(); } }, [paso.charla, cancelar]);

  const abrir = useCallback((id) => ir({ charla: id }), [ir]);
  const empezarHablando = () => { const id = nueva(); hablar(id); abrir(id); };
  const cerrarUna = (c) => (tienePendiente(c) || c.texto.trim() ? setPorCerrar(c) : cerrar(c.id));
  const terminar = (id) => { volver(); cerrar(id); };

  // Hay quien toca dos veces seguidas: el segundo toque no cuenta, porque caería en un botón que recién aparece.
  const sinDobleToque = (e) => {
    if (!e.target.closest('button, a')) return;
    const ahora = Date.now();
    if (ahora - ultimoToque.current < 600) { e.preventDefault(); e.stopPropagation(); return; }
    ultimoToque.current = ahora;
  };

  return (
    <div className="celu" onClickCapture={sinDobleToque}>
      <header className="celu__cab">
        <strong className="celu__titulo">La Trinidad</strong>
        {(actual || paso.ver) && <button type="button" className="celu__inicio" onClick={volver}>Volver al inicio</button>}
      </header>

      {!actual && <Inicio charlas={charlas} masCosas={paso.ver === 'mas'} alElegir={(t) => (t.ver ? ir({ ver: t.ver }) : abrir(nueva(t)))} alMasCosas={() => ir({ ver: 'mas' })} alAbrir={abrir} alCerrar={cerrarUna} alSalir={alSalir} />}
      {charlas.map((c) => (
        <Charla
          key={c.id} charla={c} activa={c === actual} nota={nota}
          alHablar={() => hablar(c.id)} alEnviar={(t) => enviar(c.id, t)} alEscribir={(t) => cambiar(c.id, () => ({ texto: t }))}
          alCambiarAccion={(id, cambios) => accion(c.id, id, cambios)} alVerPedidos={(fecha) => mostrarPedidos(c.id, fecha)} alTerminar={() => terminar(c.id)}
        />
      ))}

      {!actual && paso.ver !== 'mas' && (
        <footer className="celu__pie">
          <p className="celu__rotulo celu__otra">O pedime cualquier otra cosa:</p>
          <div className="celu__par">
            {nota.disponible && <button type="button" className="celu__grande" onClick={empezarHablando}><IconMic lado={28} /> Hablar</button>}
            <button type="button" className="celu__segundo" onClick={() => abrir(nueva(null, true))}>Escribir</button>
          </div>
        </footer>
      )}

      {porCerrar && (
        <div className="celu__velo">
          <div className="celu__dialogo" role="alertdialog" aria-modal="true" aria-labelledby="celu-dejar">
            <p id="celu-dejar"><b>Todavía falta confirmar algo.</b> Si la cerrás, eso no se guarda.</p>
            <button type="button" className="celu__grande" autoFocus onClick={() => { abrir(porCerrar.id); setPorCerrar(null); }}>Ver qué falta</button>
            <button type="button" className="celu__segundo" onClick={() => { cerrar(porCerrar.id); setPorCerrar(null); }}>Cerrar sin guardar</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PantallaCelu;
